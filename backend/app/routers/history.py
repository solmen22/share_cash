from uuid import UUID

from fastapi import APIRouter, Depends
from psycopg import Connection

from ..db import get_conn, get_current_user_id
from ..schemas import BillingStatus, HistoryItem, HistoryType
from ..services.payment_link import LIFETIME

router = APIRouter()

# 自分が関わる取引履歴と請求履歴を、次の4種類に分けてまとめる
#   送金した取引（transfer / out）、受け取った取引（transfer / in）、
#   自分が請求した請求（billing / out）、自分が請求された請求（billing / in）
# 列の並びは4つで揃えている。c は相手の口座、m は自分の口座
HISTORY_SQL = """
SELECT * FROM (
  SELECT 'transfer' AS type, 'out' AS direction, t.id, t.amount, t.message,
         t.completed_at AS occurred_at, true AS is_completed, t.completed_at,
         cu.id AS cp_id, cu.name AS cp_name, cu.icon_url AS cp_icon_url,
         c.account_number AS c_number, c.branch_name AS c_branch_name, c.branch_code AS c_branch_code,
         m.account_number AS m_number, m.branch_name AS m_branch_name, m.branch_code AS m_branch_code,
         COALESCE(b.id, l.id) AS billing_id, NULL::uuid AS link_id,
         NULL::timestamptz AS denied_at
  FROM transaction_history t
  JOIN bank_account m ON m.account_number = t.from_bank_account_number AND m.user_id = %(me)s
  JOIN bank_account c ON c.account_number = t.to_bank_account_number
  JOIN users cu ON cu.id = c.user_id
  LEFT JOIN billing_history b ON b.transaction_history_id = t.id
  LEFT JOIN payment_link_transaction l ON l.transaction_history_id = t.id

  UNION ALL

  SELECT 'transfer', 'in', t.id, t.amount, t.message,
         t.completed_at, true, t.completed_at,
         cu.id, cu.name, cu.icon_url,
         c.account_number, c.branch_name, c.branch_code,
         m.account_number, m.branch_name, m.branch_code,
         COALESCE(b.id, l.id) AS billing_id, NULL::uuid AS link_id,
         NULL::timestamptz AS denied_at
  FROM transaction_history t
  JOIN bank_account m ON m.account_number = t.to_bank_account_number AND m.user_id = %(me)s
  JOIN bank_account c ON c.account_number = t.from_bank_account_number
  JOIN users cu ON cu.id = c.user_id
  LEFT JOIN billing_history b ON b.transaction_history_id = t.id
  LEFT JOIN payment_link_transaction l ON l.transaction_history_id = t.id

  UNION ALL

  -- 自分が請求した：受取口座が自分の口座。相手は払う人で、相手の口座は支払いに使われた口座
  SELECT 'billing', 'out', bh.id, bh.amount, bh.message,
         bh.created_at, bh.transaction_history_id IS NOT NULL, t.completed_at,
         cu.id, cu.name, cu.icon_url,
         c.account_number, c.branch_name, c.branch_code,
         m.account_number, m.branch_name, m.branch_code,
         NULL::uuid, NULL::uuid, bh.denied_at
  FROM billing_history bh
  JOIN bank_account m ON m.account_number = bh.to_bank_account_number AND m.user_id = %(me)s
  JOIN users cu ON cu.id = bh.from_user_id
  LEFT JOIN transaction_history t ON t.id = bh.transaction_history_id
  LEFT JOIN bank_account c ON c.account_number = t.from_bank_account_number

  UNION ALL

  -- 自分が請求された：払う人が自分。相手は受取口座の持ち主で、自分の口座は支払いに使った口座
  SELECT 'billing', 'in', bh.id, bh.amount, bh.message,
         bh.created_at, bh.transaction_history_id IS NOT NULL, t.completed_at,
         cu.id, cu.name, cu.icon_url,
         c.account_number, c.branch_name, c.branch_code,
         m.account_number, m.branch_name, m.branch_code,
         NULL::uuid, NULL::uuid, bh.denied_at
  FROM billing_history bh
  JOIN bank_account c ON c.account_number = bh.to_bank_account_number
  JOIN users cu ON cu.id = c.user_id
  LEFT JOIN transaction_history t ON t.id = bh.transaction_history_id
  LEFT JOIN bank_account m ON m.account_number = t.from_bank_account_number
  WHERE bh.from_user_id = %(me)s

  UNION ALL

  -- 自分がリンクで請求した：未払いの間は相手が決まっていない。期限が切れた未払いのリンクは出さない
  SELECT 'billing', 'out', pl.id, pl.amount, pl.message,
         pl.created_at, pl.transaction_history_id IS NOT NULL, t.completed_at,
         cu.id, cu.name, cu.icon_url,
         c.account_number, c.branch_name, c.branch_code,
         m.account_number, m.branch_name, m.branch_code,
         NULL::uuid, pl.id, NULL::timestamptz
  FROM payment_link_transaction pl
  JOIN bank_account m ON m.account_number = pl.to_bank_account_number AND m.user_id = %(me)s
  LEFT JOIN transaction_history t ON t.id = pl.transaction_history_id
  LEFT JOIN bank_account c ON c.account_number = t.from_bank_account_number
  LEFT JOIN users cu ON cu.id = c.user_id
  WHERE pl.transaction_history_id IS NOT NULL OR pl.created_at > now() - %(lifetime)s::interval

  UNION ALL

  -- 自分がリンクの請求を支払った
  SELECT 'billing', 'in', pl.id, pl.amount, pl.message,
         pl.created_at, true, t.completed_at,
         cu.id, cu.name, cu.icon_url,
         c.account_number, c.branch_name, c.branch_code,
         m.account_number, m.branch_name, m.branch_code,
         NULL::uuid, pl.id, NULL::timestamptz
  FROM payment_link_transaction pl
  JOIN bank_account c ON c.account_number = pl.to_bank_account_number
  JOIN users cu ON cu.id = c.user_id
  JOIN transaction_history t ON t.id = pl.transaction_history_id
  JOIN bank_account m ON m.account_number = t.from_bank_account_number AND m.user_id = %(me)s
) AS history
WHERE (
    %(type)s = 'all'
    OR (%(type)s = 'sent' AND type = 'transfer' AND direction = 'out')
    OR (%(type)s = 'received' AND type = 'transfer' AND direction = 'in')
    OR (%(type)s = 'billing' AND type = 'billing')
  )
  -- 取消のときは、取引の種類が「すべて」でも取り消された請求だけを返す
  AND (
    %(status)s = 'all'
    OR (%(status)s = 'denied' AND denied_at IS NOT NULL)
    OR (%(status)s IN ('completed', 'pending') AND denied_at IS NULL
        AND (type <> 'billing' OR is_completed = (%(status)s = 'completed')))
  )
-- 元の請求日時は表示用に残し、取消日時・支払日時・未払いの請求日時の順に採用する
ORDER BY COALESCE(denied_at, completed_at, occurred_at) DESC, id
"""


def _account(row: dict, prefix: str) -> dict | None:
    if row[f'{prefix}_number'] is None:
        return None
    return {
        'account_number': row[f'{prefix}_number'],
        'branch_name': row[f'{prefix}_branch_name'],
        'branch_code': row[f'{prefix}_branch_code'],
    }


@router.get('/history', response_model=list[HistoryItem], summary='送金・受け取り・請求の履歴')
def list_history(
    type: HistoryType = 'all',
    status: BillingStatus = 'all',
    conn: Connection = Depends(get_conn),
    user_id: UUID = Depends(get_current_user_id),
) -> list[HistoryItem]:
    """自分が関わる履歴を新しい順に返す。取消は拒否日時のある請求だけを返す。"""
    rows = conn.execute(HISTORY_SQL, {'me': user_id, 'type': type, 'status': status, 'lifetime': LIFETIME}).fetchall()
    return [
        HistoryItem(
            type=row['type'],
            direction=row['direction'],
            id=row['id'],
            amount=row['amount'],
            message=row['message'],
            occurred_at=row['occurred_at'],
            is_completed=row['is_completed'],
            completed_at=row['completed_at'],
            denied_at=row['denied_at'],
            counterpart=(
                {'id': row['cp_id'], 'name': row['cp_name'], 'icon_url': row['cp_icon_url']} if row['cp_id'] else None
            ),
            counterpart_account=_account(row, 'c'),
            my_account=_account(row, 'm'),
            billing_id=row['billing_id'],
            link_id=row['link_id'],
        )
        for row in rows
    ]
