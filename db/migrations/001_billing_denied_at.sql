-- 既存DB用。初期データや支払い記録はそのまま保持する。
ALTER TABLE billing_history
  ADD COLUMN IF NOT EXISTS denied_at timestamptz
  CONSTRAINT billing_history_not_paid_and_denied
  CHECK (transaction_history_id IS NULL OR denied_at IS NULL);
