from typing import Any
from uuid import UUID

from psycopg import Connection

from ..schemas import BillingRequest
from .transfer import AccountNotFoundError, AccountSelectionRequiredError, NotOwnAccountError, TransferError


class SelfBillingError(TransferError):
    code = 'SELF_BILLING'


class PayerNotFoundError(TransferError):
    status_code = 404
    code = 'PAYER_NOT_FOUND'


def _resolve_to_account(conn: Connection, user_id: UUID, account_number: str | None) -> str:
    """受け取る口座を決める。指定がなければ自分の唯一の口座、指定があれば自分の口座かを確かめる"""
    if account_number is None:
        rows = conn.execute(
            'SELECT account_number FROM bank_account WHERE user_id = %s', (user_id,)
        ).fetchall()
        if not rows:
            raise AccountNotFoundError('受け取る口座がありません')
        if len(rows) > 1:
            raise AccountSelectionRequiredError('受け取る口座を選択してください')
        return rows[0]['account_number']

    account = conn.execute(
        'SELECT user_id FROM bank_account WHERE account_number = %s', (account_number,)
    ).fetchone()
    if account is None:
        raise AccountNotFoundError('受け取る口座が見つかりません')
    if account['user_id'] != user_id:
        raise NotOwnAccountError('自分の口座以外では受け取れません')
    return account_number


def create_billing(conn: Connection, user_id: UUID, request: BillingRequest) -> dict[str, Any]:
    """請求を記録する。お金は動かさないため、残高と取引履歴は変更しない"""
    with conn.transaction():
        if request.from_user_id == user_id:
            raise SelfBillingError('自分には請求できません')
        to_number = _resolve_to_account(conn, user_id, request.to_bank_account_number)
        # 口座を持たない相手は支払えないため、請求できない
        payer = conn.execute(
            'SELECT 1 FROM bank_account WHERE user_id = %s LIMIT 1', (request.from_user_id,)
        ).fetchone()
        if payer is None:
            raise PayerNotFoundError('請求先が見つかりません')

        return conn.execute(
            """
            INSERT INTO billing_history (from_user_id, to_bank_account_number, amount, message)
            VALUES (%s, %s, %s, %s)
            RETURNING id, from_user_id, to_bank_account_number, amount, message, created_at
            """,
            (request.from_user_id, to_number, request.amount, request.message),
        ).fetchone()
