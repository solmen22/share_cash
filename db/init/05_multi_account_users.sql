-- 複数の口座を持つユーザーの確認用データ。自動テストでは読み込まない（backend/tests/conftest.py）
-- ユーザー選択画面でこのユーザーを選ぶと、ホーム画面で使う口座を選べる
-- ほかのユーザーで送金するときは、送金先としてこのユーザーの口座を選べる
-- 口座 3000003 は残高 0円にして、残高不足の表示を確かめられるようにした
-- 再実行しても、追加済みのユーザーと口座はそのまま残す（残高は戻さない）
BEGIN;

INSERT INTO users (id, name, icon_url) VALUES
  ('00000000-0000-4000-8000-000000000020', '森 大和', '/icons/human2.png')
ON CONFLICT (id) DO NOTHING;

INSERT INTO bank_account (account_number, user_id, branch_name, branch_code, balance) VALUES
  ('3000001', '00000000-0000-4000-8000-000000000020', '本店', '001', 20000),
  ('3000002', '00000000-0000-4000-8000-000000000020', '東支店', '101', 3000),
  ('3000003', '00000000-0000-4000-8000-000000000020', '西支店', '102', 0)
ON CONFLICT (account_number) DO NOTHING;

-- ログイン ID は mori_yamato、パスワードは開発用の password（02_seed.sql と同じハッシュ）
INSERT INTO user_credentials (user_id, login_id, password_hash)
VALUES ('00000000-0000-4000-8000-000000000020', 'mori_yamato', '$argon2id$v=19$m=65536,t=3,p=4$9y+zc0hIzOluM5TQRU2bYA$G1syCLau/DTuKKplE1OGltg0MQMsqsjr7DxcSlWoqcQ')
ON CONFLICT (user_id) DO NOTHING;

COMMIT;
