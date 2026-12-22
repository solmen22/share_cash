from uuid import UUID

from fastapi import APIRouter, Depends
from psycopg import Connection

from ..db import get_conn, get_current_user_id
from ..schemas import Recipient

router = APIRouter()


@router.get('/recipients', response_model=list[Recipient], summary='送金相手の一覧')
def list_recipients(
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> list[Recipient]:
    """自分以外で、口座を1つ以上持つユーザーを、口座の一覧付きで返す"""
    rows = conn.execute(
        """
        SELECT u.id, u.name, u.icon_url, a.account_number, a.branch_name, a.branch_code
        FROM users u
        JOIN bank_account a ON a.user_id = u.id
        WHERE u.id <> %s
        ORDER BY u.id, a.account_number
        """,
        (user_id,),
    ).fetchall()

    recipients: dict[UUID, dict] = {}
    for row in rows:
        recipient = recipients.setdefault(
            row['id'],
            {'id': row['id'], 'name': row['name'], 'icon_url': row['icon_url'], 'accounts': []},
        )
        recipient['accounts'].append(
            {
                'account_number': row['account_number'],
                'branch_name': row['branch_name'],
                'branch_code': row['branch_code'],
            }
        )
    return [Recipient(**recipient) for recipient in recipients.values()]
