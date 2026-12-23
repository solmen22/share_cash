from uuid import UUID

from fastapi import APIRouter, Depends
from psycopg import Connection

from ..db import get_conn, require_user_switch
from ..schemas import DevUser

# 検証用のユーザー選択画面のための API。ユーザー切り替えが無効な場合は 404 を返す
router = APIRouter(dependencies=[Depends(require_user_switch)])


@router.get('/users', response_model=list[DevUser], summary='全ユーザーの一覧（検証用）')
def list_users(conn: Connection = Depends(get_conn)) -> list[DevUser]:
    """DB にいる全ユーザーを、口座と残高付きで返す。口座を持たないユーザーも含める"""
    rows = conn.execute(
        """
        SELECT u.id, u.name, u.icon_url,
               a.account_number, a.branch_name, a.branch_code, a.balance
        FROM users u
        LEFT JOIN bank_account a ON a.user_id = u.id
        ORDER BY u.id, a.account_number
        """
    ).fetchall()

    users: dict[UUID, dict] = {}
    for row in rows:
        user = users.setdefault(
            row['id'], {'id': row['id'], 'name': row['name'], 'icon_url': row['icon_url'], 'accounts': []}
        )
        if row['account_number'] is not None:
            user['accounts'].append(
                {
                    'account_number': row['account_number'],
                    'branch_name': row['branch_name'],
                    'branch_code': row['branch_code'],
                    'balance': row['balance'],
                }
            )
    return [DevUser(**user) for user in users.values()]
