from typing import Any
from uuid import UUID

from psycopg import Connection

from ..schemas import TransferRequest


class TransferError(Exception):
    status_code = 400
    code = 'TRANSFER_ERROR'

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class AccountNotFoundError(TransferError):
    status_code = 404
    code = 'ACCOUNT_NOT_FOUND'


class AccountSelectionRequiredError(TransferError):
    code = 'ACCOUNT_SELECTION_REQUIRED'


class NotOwnAccountError(TransferError):
    status_code = 403
    code = 'NOT_OWN_ACCOUNT'


class SameAccountError(TransferError):
    code = 'SAME_ACCOUNT'


class InsufficientBalanceError(TransferError):
    code = 'INSUFFICIENT_BALANCE'


def _resolve_from_account(conn: Connection, user_id: UUID) -> str:
    """送金元が指定されていない場合に、自分の唯一の口座を送金元にする"""
    rows = conn.execute(
        'SELECT account_number FROM bank_account WHERE user_id = %s', (user_id,)
    ).fetchall()
    if not rows:
        raise AccountNotFoundError('送金元の口座がありません')
    if len(rows) > 1:
        raise AccountSelectionRequiredError('送金元の口座を選択してください')
    return rows[0]['account_number']


def transfer(conn: Connection, user_id: UUID, request: TransferRequest) -> dict[str, Any]:
    """送金する。残高の減算・加算と履歴の記録を1つのトランザクションで行い、途中で失敗したらすべて取り消す"""
    to_number = request.to_bank_account_number

    with conn.transaction():
        from_number = request.from_bank_account_number or _resolve_from_account(conn, user_id)
        if from_number == to_number:
            raise SameAccountError('同じ口座には送金できません')

        # 2つの口座の行をロックしてから残高を確認する。ほかの送金が同じ口座を操作している間は待つ。
        # A から B と B から A の送金が同時に来ても互いに待ち続けないよう、口座番号の順にロックする
        rows = conn.execute(
            """
            SELECT account_number, user_id, balance
            FROM bank_account
            WHERE account_number IN (%s, %s)
            ORDER BY account_number
            FOR UPDATE
            """,
            (from_number, to_number),
        ).fetchall()
        accounts = {row['account_number']: row for row in rows}

        sender = accounts.get(from_number)
        if sender is None:
            raise AccountNotFoundError('送金元の口座が見つかりません')
        if sender['user_id'] != user_id:
            raise NotOwnAccountError('自分の口座以外からは送金できません')
        if to_number not in accounts:
            raise AccountNotFoundError('送金先の口座が見つかりません')
        if sender['balance'] < request.amount:
            raise InsufficientBalanceError('残高を超える金額は送金できません')

        history = conn.execute(
            """
            INSERT INTO transaction_history
              (from_bank_account_number, to_bank_account_number, amount, message)
            VALUES (%s, %s, %s, %s)
            RETURNING id
            """,
            (from_number, to_number, request.amount, request.message),
        ).fetchone()

        from_balance = conn.execute(
            'UPDATE bank_account SET balance = balance - %s WHERE account_number = %s RETURNING balance',
            (request.amount, from_number),
        ).fetchone()['balance']
        conn.execute(
            'UPDATE bank_account SET balance = balance + %s WHERE account_number = %s',
            (request.amount, to_number),
        )

        # 送金元の減算と送金先の加算が終わったため、お金の授受が完了したとして記録する
        completed = conn.execute(
            """
            UPDATE transaction_history SET is_complete = true WHERE id = %s
            RETURNING id, from_bank_account_number, to_bank_account_number,
                      amount, message, created_at, is_complete
            """,
            (history['id'],),
        ).fetchone()

    return {**completed, 'from_balance': from_balance}
