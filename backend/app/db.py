from collections.abc import Iterator
from uuid import UUID

from fastapi import Depends, HTTPException, Request
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from . import config
from .security import hash_session_token


def create_pool(database_url: str) -> ConnectionPool:
    return ConnectionPool(database_url, kwargs={'row_factory': dict_row}, open=True)


def get_conn(request: Request) -> Iterator[Connection]:
    """要求ごとに接続を1つ貸し出す。処理が例外なく終われば確定し、例外が出れば取り消す"""
    with request.app.state.pool.connection() as conn:
        yield conn


def get_current_user_id(request: Request, conn: Connection = Depends(get_conn)) -> UUID:
    """操作している自分の id。ログインの Cookie に対応する sessions の行から決める。

    Cookie がない場合と、ログアウトなどで行が消えている場合は 401 を返す。
    同じ要求の中では get_conn と同じ接続を使う（FastAPI は1回の要求で依存関係の結果を使い回す）。
    """
    token = request.cookies.get(config.settings.session_cookie_name)
    if token:
        row = conn.execute(
            'SELECT user_id FROM sessions WHERE token_hash = %s', (hash_session_token(token),)
        ).fetchone()
        if row is not None:
            return row['user_id']
    raise HTTPException(
        status_code=401,
        detail={'code': 'NOT_AUTHENTICATED', 'message': 'ログインしてください'},
    )


def require_user_switch() -> None:
    """検証用の簡易ログインが無効な場合は、存在しない API として扱う"""
    if not config.settings.allow_user_switch:
        raise HTTPException(status_code=404, detail='Not Found')
