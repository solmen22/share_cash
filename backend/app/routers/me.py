from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from psycopg import Connection

from ..db import get_conn, get_current_user_id
from ..schemas import Me

router = APIRouter()


@router.get('/me', response_model=Me, summary='自分の情報と口座の一覧')
def read_me(
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> Me:
    user = conn.execute(
        'SELECT id, name, icon_url FROM users WHERE id = %s', (user_id,)
    ).fetchone()
    if user is None:
        raise HTTPException(status_code=404, detail='ユーザーが見つかりません')
    accounts = conn.execute(
        """
        SELECT account_number, branch_name, branch_code, balance
        FROM bank_account
        WHERE user_id = %s
        ORDER BY account_number
        """,
        (user_id,),
    ).fetchall()
    return Me(**user, accounts=accounts)
