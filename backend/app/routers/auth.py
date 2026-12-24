from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from psycopg import Connection

from .. import config
from ..db import get_conn, require_user_switch
from ..schemas import DevLoginRequest, LoginRequest
from ..security import hash_session_token, new_session_token, verify_password

router = APIRouter()

# Chrome は Cookie の保存期間を最長400日に制限する。セッション自体には期限を設けない
COOKIE_MAX_AGE = 400 * 24 * 60 * 60


def _start_session(conn: Connection, response: Response, user_id: UUID) -> None:
    """sessions に行を作り、その値を Cookie で返す。ログインのたびに新しい値を作る"""
    token = new_session_token()
    conn.execute(
        'INSERT INTO sessions (token_hash, user_id) VALUES (%s, %s)',
        (hash_session_token(token), user_id),
    )
    settings = config.settings
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        max_age=COOKIE_MAX_AGE,
        httponly=True,
        samesite='lax',
        secure=settings.cookie_secure,
        path='/api',
    )


@router.post('/login', status_code=status.HTTP_204_NO_CONTENT, summary='ログイン')
def login(body: LoginRequest, response: Response, conn: Connection = Depends(get_conn)) -> None:
    """ログイン ID とパスワードを照合し、合えばログインの Cookie を返す。

    ID が存在しない場合とパスワードが違う場合は、同じ 401 を返す。
    """
    row = conn.execute(
        'SELECT user_id, password_hash FROM user_credentials WHERE login_id = %s', (body.login_id,)
    ).fetchone()
    if not verify_password(row['password_hash'] if row else None, body.password):
        raise HTTPException(
            status_code=401,
            detail={'code': 'INVALID_CREDENTIALS', 'message': 'ログイン ID またはパスワードが違います'},
        )
    _start_session(conn, response, row['user_id'])


@router.post(
    '/dev/login',
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_user_switch)],
    summary='簡易ログイン（検証用）',
)
def dev_login(body: DevLoginRequest, response: Response, conn: Connection = Depends(get_conn)) -> None:
    """パスワードを照合せずに、指定したユーザーとしてログインする。ALLOW_USER_SWITCH=false の場合は 404"""
    if conn.execute('SELECT 1 FROM users WHERE id = %s', (body.user_id,)).fetchone() is None:
        raise HTTPException(
            status_code=404,
            detail={'code': 'USER_NOT_FOUND', 'message': 'ユーザーが見つかりません'},
        )
    _start_session(conn, response, body.user_id)


@router.post('/logout', status_code=status.HTTP_204_NO_CONTENT, summary='ログアウト')
def logout(request: Request, response: Response, conn: Connection = Depends(get_conn)) -> None:
    """Cookie に対応する sessions の行を消し、Cookie も消す。未ログインの場合も 204 を返す"""
    settings = config.settings
    token = request.cookies.get(settings.session_cookie_name)
    if token:
        conn.execute('DELETE FROM sessions WHERE token_hash = %s', (hash_session_token(token),))
    response.delete_cookie(
        key=settings.session_cookie_name,
        path='/api',
        httponly=True,
        samesite='lax',
        secure=settings.cookie_secure,
    )
