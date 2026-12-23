from typing import Any
from uuid import UUID

from psycopg import Connection

from ..schemas import BillingPaymentRequest, PaymentLinkRequest, TransferRequest
from .billing import _resolve_to_account
from .transfer import TransferError, transfer

# リンクが使える期間（PostgreSQL の interval）
LIFETIME = '1 day'


class LinkNotFoundError(TransferError):
    # 存在しない、取り消された、期限が切れた、のどれでも同じ応答にする
    status_code = 404
    code = 'LINK_NOT_FOUND'


class LinkAlreadyPaidError(TransferError):
    status_code = 409
    code = 'LINK_ALREADY_PAID'


class SelfPaymentError(TransferError):
    code = 'SELF_PAYMENT'


def _not_found() -> LinkNotFoundError:
    return LinkNotFoundError('このリンクは使えません（期限切れ、または取り消されています）')


def delete_expired_links(conn: Connection) -> None:
    """期限が切れた未払いのリンクを削除する"""
    conn.execute(
        """
        DELETE FROM payment_link_transaction
        WHERE transaction_history_id IS NULL AND created_at <= now() - %s::interval
        """,
        (LIFETIME,),
    )


def get_link(conn: Connection, user_id: UUID, link_id: UUID) -> dict[str, Any]:
    """リンクの内容を返す。期限が切れた未払いのリンクは、削除される前でも存在しない扱いにする"""
    row = conn.execute(
        """
        SELECT l.id, l.amount, l.message, l.created_at, l.created_at + %s::interval AS expires_at,
               l.transaction_history_id IS NOT NULL AS is_paid,
               a.account_number, a.branch_name, a.branch_code,
               u.id AS requester_id, u.name, u.icon_url
        FROM payment_link_transaction l
        JOIN bank_account a ON a.account_number = l.to_bank_account_number
        JOIN users u ON u.id = a.user_id
        WHERE l.id = %s
          AND (l.transaction_history_id IS NOT NULL OR l.created_at > now() - %s::interval)
        """,
        (LIFETIME, link_id, LIFETIME),
    ).fetchone()
    if row is None:
        raise _not_found()
    return {
        'id': row['id'],
        'amount': row['amount'],
        'message': row['message'],
        'created_at': row['created_at'],
        'expires_at': row['expires_at'],
        'is_paid': row['is_paid'],
        'is_own': row['requester_id'] == user_id,
        'requester': {'id': row['requester_id'], 'name': row['name'], 'icon_url': row['icon_url']},
        'to_account': {
            'account_number': row['account_number'],
            'branch_name': row['branch_name'],
            'branch_code': row['branch_code'],
        },
    }


def create_link(conn: Connection, user_id: UUID, request: PaymentLinkRequest) -> dict[str, Any]:
    with conn.transaction():
        to_number = _resolve_to_account(conn, user_id, request.to_bank_account_number)
        link_id = conn.execute(
            """
            INSERT INTO payment_link_transaction (to_bank_account_number, amount, message)
            VALUES (%s, %s, %s)
            RETURNING id
            """,
            (to_number, request.amount, request.message),
        ).fetchone()['id']
        return get_link(conn, user_id, link_id)


def _lock_link(conn: Connection, link_id: UUID) -> dict[str, Any]:
    """リンクの行をロックする。同時の支払いや取り消しは、先の処理が終わるまで待つ"""
    link = conn.execute(
        """
        SELECT l.to_bank_account_number, l.amount, l.transaction_history_id,
               l.created_at <= now() - %s::interval AS is_expired, a.user_id AS requester_id
        FROM payment_link_transaction l
        JOIN bank_account a ON a.account_number = l.to_bank_account_number
        WHERE l.id = %s
        FOR UPDATE OF l
        """,
        (LIFETIME, link_id),
    ).fetchone()
    if link is None or (link['transaction_history_id'] is None and link['is_expired']):
        raise _not_found()
    return link


def cancel_link(conn: Connection, user_id: UUID, link_id: UUID) -> None:
    with conn.transaction():
        link = _lock_link(conn, link_id)
        # 他人のリンクは、存在しない場合と同じ応答にする
        if link['requester_id'] != user_id:
            raise _not_found()
        if link['transaction_history_id'] is not None:
            raise LinkAlreadyPaidError('このリンクは支払済みのため取り消せません')
        conn.execute('DELETE FROM payment_link_transaction WHERE id = %s', (link_id,))


def pay_link(
    conn: Connection, user_id: UUID, link_id: UUID, request: BillingPaymentRequest
) -> dict[str, Any]:
    """リンクの請求を支払う。送金と、支払済にする記録を1つのトランザクションで行う"""
    with conn.transaction():
        link = _lock_link(conn, link_id)
        if link['transaction_history_id'] is not None:
            raise LinkAlreadyPaidError('このリンクは支払済みです')
        if link['requester_id'] == user_id:
            raise SelfPaymentError('自分が発行したリンクは支払えません')

        # 送金先と金額は画面から受け取らず、リンクの内容を使う
        result = transfer(
            conn,
            user_id,
            TransferRequest(
                to_bank_account_number=link['to_bank_account_number'],
                from_bank_account_number=request.from_bank_account_number,
                amount=link['amount'],
                message=request.message,
            ),
        )
        conn.execute(
            'UPDATE payment_link_transaction SET transaction_history_id = %s WHERE id = %s',
            (result['id'], link_id),
        )
    return result
