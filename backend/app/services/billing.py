from typing import Any
from uuid import UUID

from psycopg import Connection

from ..schemas import BillingPaymentRequest, TransferRequest
from .transfer import TransferError, transfer


class BillingNotFoundError(TransferError):
    status_code = 404
    code = 'BILLING_NOT_FOUND'


class BillingAlreadyPaidError(TransferError):
    status_code = 409
    code = 'BILLING_ALREADY_PAID'


def list_unpaid_billings(conn: Connection, user_id: UUID) -> list[dict[str, Any]]:
    """自分宛ての未払いの請求を、新しい順に返す。請求した人は、もらう口座の持ち主とする"""
    rows = conn.execute(
        """
        SELECT b.id, b.amount, b.message, b.created_at,
               a.account_number, a.branch_name, a.branch_code,
               u.id AS requester_id, u.name, u.icon_url
        FROM billing_history b
        JOIN bank_account a ON a.account_number = b.to_bank_account_number
        JOIN users u ON u.id = a.user_id
        WHERE b.from_user_id = %s AND b.transaction_history_id IS NULL
        ORDER BY b.created_at DESC, b.id
        """,
        (user_id,),
    ).fetchall()
    return [
        {
            'id': row['id'],
            'amount': row['amount'],
            'message': row['message'],
            'created_at': row['created_at'],
            'requester': {'id': row['requester_id'], 'name': row['name'], 'icon_url': row['icon_url']},
            'to_account': {
                'account_number': row['account_number'],
                'branch_name': row['branch_name'],
                'branch_code': row['branch_code'],
            },
        }
        for row in rows
    ]


def pay_billing(
    conn: Connection, user_id: UUID, billing_id: UUID, request: BillingPaymentRequest
) -> dict[str, Any]:
    """請求を支払う。送金と、請求を支払済にする記録を1つのトランザクションで行う"""
    with conn.transaction():
        # 請求の行をロックしてから未払いかを確認する。同じ請求への支払いが同時に来た場合、
        # 後の処理は先の処理が終わるまで待ち、支払済であることを確認して失敗する
        billing = conn.execute(
            """
            SELECT from_user_id, to_bank_account_number, amount, transaction_history_id
            FROM billing_history
            WHERE id = %s
            FOR UPDATE
            """,
            (billing_id,),
        ).fetchone()
        # 他人宛ての請求は、あることを知らせないよう、存在しない場合と同じ応答にする
        if billing is None or billing['from_user_id'] != user_id:
            raise BillingNotFoundError('請求が見つかりません')
        if billing['transaction_history_id'] is not None:
            raise BillingAlreadyPaidError('この請求は支払済みです')

        # 送金先と金額は画面から受け取らず、請求の内容を使う
        result = transfer(
            conn,
            user_id,
            TransferRequest(
                to_bank_account_number=billing['to_bank_account_number'],
                from_bank_account_number=request.from_bank_account_number,
                amount=billing['amount'],
                message=request.message,
            ),
        )
        conn.execute(
            'UPDATE billing_history SET transaction_history_id = %s WHERE id = %s',
            (result['id'], billing_id),
        )
    return result
