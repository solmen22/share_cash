from typing import Any
from uuid import UUID

from psycopg import Connection

from ..schemas import BillingPaymentRequest, BillingRequest, TransferRequest
from .transfer import (
    AccountNotFoundError,
    AccountSelectionRequiredError,
    NotOwnAccountError,
    TransferError,
    transfer,
)

# ---- 請求の作成（KITAMURA さん）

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


# ---- 自分宛ての請求の一覧と支払い（Tanaka さん）

class BillingNotFoundError(TransferError):
    status_code = 404
    code = 'BILLING_NOT_FOUND'


class BillingAlreadyPaidError(TransferError):
    status_code = 409
    code = 'BILLING_ALREADY_PAID'


class BillingAlreadyDeniedError(TransferError):
    status_code = 409
    code = 'BILLING_ALREADY_DENIED'


def list_unpaid_billings(conn: Connection, user_id: UUID) -> list[dict[str, Any]]:
    """自分宛ての未払いの請求を、新しい順に返す。請求した人は、もらう口座の持ち主とする"""
    rows = conn.execute(
        """
        SELECT b.id, b.amount, b.message, b.created_at, now() - b.created_at AS elapsed,
               a.account_number, a.branch_name, a.branch_code,
               u.id AS requester_id, u.name, u.icon_url
        FROM billing_history b
        JOIN bank_account a ON a.account_number = b.to_bank_account_number
        JOIN users u ON u.id = a.user_id
        WHERE b.from_user_id = %s AND b.transaction_history_id IS NULL AND b.denied_at IS NULL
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
            # 日付の切り替わりではなく、請求時刻から24時間ごとに1日と数える
            'elapsed_days': max(0, row['elapsed'].days),
            'requester': {'id': row['requester_id'], 'name': row['name'], 'icon_url': row['icon_url']},
            'to_account': {
                'account_number': row['account_number'],
                'branch_name': row['branch_name'],
                'branch_code': row['branch_code'],
            },
        }
        for row in rows
    ]


def _lock_unpaid_billing(conn: Connection, user_id: UUID, billing_id: UUID) -> dict[str, Any]:
    """支払いと拒否で同じ行をロックし、先に確定した処理だけを有効にする。"""
    billing = conn.execute(
        """
        SELECT to_bank_account_number, amount, transaction_history_id, denied_at
        FROM billing_history
        WHERE id = %s AND from_user_id = %s
        FOR UPDATE
        """,
        (billing_id, user_id),
    ).fetchone()
    if billing is None:
        raise BillingNotFoundError('請求が見つかりません')
    if billing['transaction_history_id'] is not None:
        raise BillingAlreadyPaidError('この請求は支払済みです')
    if billing['denied_at'] is not None:
        raise BillingAlreadyDeniedError('この請求はすでに取り消されています')
    return billing


def deny_billing(conn: Connection, user_id: UUID, billing_id: UUID) -> dict[str, Any]:
    with conn.transaction():
        _lock_unpaid_billing(conn, user_id, billing_id)
        return conn.execute(
            """
            UPDATE billing_history SET denied_at = clock_timestamp()
            WHERE id = %s RETURNING id, denied_at
            """,
            (billing_id,),
        ).fetchone()


def pay_billing(
    conn: Connection, user_id: UUID, billing_id: UUID, request: BillingPaymentRequest
) -> dict[str, Any]:
    """請求を支払う。送金と、請求を支払済にする記録を1つのトランザクションで行う"""
    with conn.transaction():
        billing = _lock_unpaid_billing(conn, user_id, billing_id)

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
