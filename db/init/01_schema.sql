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

-- is_complete は、送金元の残高の減算と送金先の残高の加算が両方終わったときに true にする
CREATE TABLE transaction_history (
  id                       uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  from_bank_account_number char(7)     NOT NULL REFERENCES bank_account (account_number),
  to_bank_account_number   char(7)     NOT NULL REFERENCES bank_account (account_number),
  amount                   bigint      NOT NULL CHECK (amount > 0),
  -- メッセージがない場合は空文字ではなく NULL で持つ
  message                  varchar(50) CHECK (message <> ''),
  created_at               timestamptz NOT NULL DEFAULT now(),
  is_complete              boolean     NOT NULL DEFAULT false,
  CONSTRAINT transaction_history_different_accounts
    CHECK (from_bank_account_number <> to_bank_account_number)
);

-- 履歴画面で、口座ごとに送金した記録と受け取った記録を新しい順に取り出すための索引
CREATE INDEX transaction_history_from_idx ON transaction_history (from_bank_account_number, created_at DESC);
CREATE INDEX transaction_history_to_idx   ON transaction_history (to_bank_account_number, created_at DESC);
