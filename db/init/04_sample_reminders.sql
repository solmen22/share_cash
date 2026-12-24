-- ホームの未払い請求ポップアップを確認するユーザー。再実行しても支払い状況や残高を戻さない。
BEGIN;

INSERT INTO users (id, name, icon_url)
VALUES ('00000000-0000-4000-8000-000000000019', '1週間以上前の未払い請求', '/icons/human6.png')
ON CONFLICT (id) DO NOTHING;

INSERT INTO bank_account (account_number, user_id, branch_name, branch_code, balance)
VALUES ('2000019', '00000000-0000-4000-8000-000000000019', '本店', '001', 10000)
ON CONFLICT (account_number) DO NOTHING;

-- ログイン ID は reminder、パスワードは開発用の password（02_seed.sql と同じハッシュ）
INSERT INTO user_credentials (user_id, login_id, password_hash)
VALUES ('00000000-0000-4000-8000-000000000019', 'reminder', '$argon2id$v=19$m=65536,t=3,p=4$9y+zc0hIzOluM5TQRU2bYA$G1syCLau/DTuKKplE1OGltg0MQMsqsjr7DxcSlWoqcQ')
ON CONFLICT (user_id) DO NOTHING;

-- 先頭6件が通知対象。最後の1件は通常の一覧にだけ出ることを確認する。
INSERT INTO billing_history (id, from_user_id, to_bank_account_number, amount, message, created_at)
SELECT id::uuid, '00000000-0000-4000-8000-000000000019', account, amount, message, now() - days * interval '24 hours'
FROM (VALUES
  ('30000000-0000-4000-8000-000000000001', '2000001', 2500, '食事代', 14),
  ('30000000-0000-4000-8000-000000000002', '2000003', 1200, 'チケット代', 12),
  ('30000000-0000-4000-8000-000000000003', '2000004',  600, 'タクシー代', 10),
  ('30000000-0000-4000-8000-000000000004', '2000005',  450, 'カフェ代', 9),
  ('30000000-0000-4000-8000-000000000005', '2000006',  800, 'お土産代', 8),
  ('30000000-0000-4000-8000-000000000006', '2000002', 1600, 'ランチ代', 7),
  ('30000000-0000-4000-8000-000000000007', '2000007',  300, '飲み物代', 1)
) AS samples(id, account, amount, message, days)
ON CONFLICT (id) DO NOTHING;

COMMIT;
