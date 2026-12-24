-- 表の定義

CREATE TABLE users (
  id       uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name     varchar(50) NOT NULL,
  icon_url text        NOT NULL
);

-- 1人のユーザーが複数の口座を持てる
CREATE TABLE bank_account (
  account_number char(7)     PRIMARY KEY CHECK (account_number ~ '^[0-9]{7}$'),
  user_id        uuid        NOT NULL REFERENCES users (id),
  branch_name    varchar(50) NOT NULL,
  branch_code    char(3)     NOT NULL CHECK (branch_code ~ '^[0-9]{3}$'),
  balance        bigint      NOT NULL CHECK (balance >= 0)
);

CREATE INDEX bank_account_user_id_idx ON bank_account (user_id);

-- 取引履歴。お金の授受が完了した送金だけを記録する
CREATE TABLE transaction_history (
  id                       uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- from は払う側、to はもらう側
  from_bank_account_number char(7)     NOT NULL REFERENCES bank_account (account_number),
  to_bank_account_number   char(7)     NOT NULL REFERENCES bank_account (account_number),
  amount                   bigint      NOT NULL CHECK (amount > 0),
  -- メッセージがない場合は空文字ではなく NULL で持つ
  message                  varchar(50) CHECK (message <> ''),
  completed_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transaction_history_different_accounts
    CHECK (from_bank_account_number <> to_bank_account_number)
);

-- 履歴画面で、口座ごとに送金した記録と受け取った記録を新しい順に取り出すための索引
CREATE INDEX transaction_history_from_idx ON transaction_history (from_bank_account_number, completed_at DESC);
CREATE INDEX transaction_history_to_idx   ON transaction_history (to_bank_account_number, completed_at DESC);

-- 請求履歴。from は払う人（ユーザー）、to はもらう口座
-- 払う人は複数の口座を持てるため、どの口座から払うかは支払い時に決め、取引履歴の from に記録する
-- transaction_history_id と denied_at が両方 NULL なら未払い
CREATE TABLE billing_history (
  id                     uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user_id           uuid        NOT NULL REFERENCES users (id),
  to_bank_account_number char(7)     NOT NULL REFERENCES bank_account (account_number),
  amount                 bigint      NOT NULL CHECK (amount > 0),
  message                varchar(50) CHECK (message <> ''),
  created_at             timestamptz NOT NULL DEFAULT now(),
  -- 1つの取引が2つの請求の支払いとして記録されないよう UNIQUE にする
  transaction_history_id uuid        UNIQUE REFERENCES transaction_history (id),
  denied_at              timestamptz,
  CONSTRAINT billing_history_not_paid_and_denied
    CHECK (transaction_history_id IS NULL OR denied_at IS NULL)
);

-- 払う人ごと、もらう口座ごとに請求を新しい順に取り出すための索引
CREATE INDEX billing_history_from_idx ON billing_history (from_user_id, created_at DESC);
CREATE INDEX billing_history_to_idx   ON billing_history (to_bank_account_number, created_at DESC);

-- ログインの認証情報。users と分け、ユーザーの一覧などの API でパスワードのハッシュを返さないようにする
-- login_id はユーザーが決める ID（英小文字・数字・_ の3〜30文字）
-- password_hash は argon2 のハッシュ。元のパスワードは保存しない
CREATE TABLE user_credentials (
  user_id       uuid        PRIMARY KEY REFERENCES users (id),
  login_id      varchar(30) NOT NULL UNIQUE CHECK (login_id ~ '^[a-z0-9_]{3,30}$'),
  password_hash text        NOT NULL
);

-- ログイン中の記録。ログイン（簡易ログインを含む）のたびに1行を作り、ログアウトで消す。期限は設けない
-- token_hash は Cookie に入れた値の SHA-256。DB の中身が漏れても、ここから Cookie の値は作れない
-- 1人が複数のブラウザでログインできるよう、1人に複数行を許す
CREATE TABLE sessions (
  token_hash bytea       PRIMARY KEY,
  user_id    uuid        NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX sessions_user_id_idx ON sessions (user_id);

-- リンクでの請求。払う人は決めずに作り、リンクを開いて支払った人が払う。to はもらう口座
-- 支払われるまで transaction_history_id は NULL
-- 未払いのまま作成から1日たった行は失効とし、API サーバーが削除する。支払済の行は履歴に使うため残す
-- 発行を取り消した場合は行を削除する
CREATE TABLE payment_link_transaction (
  id                     uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  to_bank_account_number char(7)     NOT NULL REFERENCES bank_account (account_number),
  amount                 bigint      NOT NULL CHECK (amount > 0),
  message                varchar(50) CHECK (message <> ''),
  created_at             timestamptz NOT NULL DEFAULT now(),
  transaction_history_id uuid        UNIQUE REFERENCES transaction_history (id)
);

CREATE INDEX payment_link_transaction_to_idx ON payment_link_transaction (to_bank_account_number, created_at DESC);
