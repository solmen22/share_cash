# share_cash API サーバー

Python（FastAPI）で作成した API サーバーである。データは PostgreSQL に保存する。画面（`frontend`）は、Vite の開発用サーバーを通して `/api` 以下を呼び出す。

## 起動

### PostgreSQL

Docker Desktop を起動した状態で、リポジトリ直下で次を実行する。

```
docker compose up -d
```

初回起動時に `db/init` の SQL が実行され、表の定義と初期データが入る。データはボリューム `share_cash_db-data` に保存される。2回目以降の起動では SQL は実行されず、前回までのデータが残る。

**請求の拒否機能を追加する前から使っている DB** には、リポジトリ直下の PowerShell で次を実行して取消日時の列を追加する。既存データは残る。新規 DB では `01_schema.sql` に含まれるため実行不要。

```powershell
Get-Content -Raw -Encoding utf8 db/migrations/001_billing_denied_at.sql | docker compose exec -T db psql -U share_cash -d share_cash -v ON_ERROR_STOP=1
```

既存の開発用 DB に未払い通知の確認用ユーザー「1週間以上前の未払い請求」さんを追加する場合は、次を実行する。再実行しても支払い状況や残高はリセットされない。

```
docker compose exec db psql -U share_cash -d share_cash -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/04_sample_reminders.sql
```

| 操作 | コマンド |
|---|---|
| 停止する | `docker compose stop` |
| 初期データの状態に戻す | `docker compose down`、`docker volume rm share_cash_db-data`、`docker compose up -d` の順に実行する。`docker volume ls` に `share_cash_db-data` が残っていると、初期化が行われず前の DB がそのまま起動する |
| SQL を直接実行する | `docker compose exec db psql -U share_cash` |

パソコンに PostgreSQL を直接インストールしていて 5432 番の通信口を使っている場合は、`compose.yaml` の `ports` を `"5433:5432"` などに変え、`.env` の `DATABASE_URL` の番号も合わせて変える。

### API サーバー

Python 3.10 以上が必要である。作成時は 3.13 で動作を確認した。`backend` フォルダで次を実行する。

Windows（PowerShell）の場合：

```
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --env-file .env
```

macOS の場合は、1行目を `python3 -m venv .venv`、2行目を `source .venv/bin/activate`、4行目を `cp .env.example .env` にする。

2回目以降は、2行目と5行目だけを実行する。http://localhost:8000/docs を開くと、API の一覧をブラウザから試せる。

## 設定（.env）

| 項目 | 内容 |
|---|---|
| `DATABASE_URL` | PostgreSQL の接続先 |
| `CURRENT_USER_ID` | 操作している自分として扱うユーザーの id。ログイン機能ができるまでの仮の仕組みで、初期設定は「サンプル」さん。`X-User-Id` が付いていない要求に使う |
| `ALLOW_USER_SWITCH` | 検証用のユーザー切り替え。`true`（省略時も `true`）の間は、要求に付いた `X-User-Id` のユーザーとして処理し、`GET /api/users` を使える。誰でも他人として操作できるため、開発と検証のとき以外は `false` にする |
| `CORS_ORIGINS` | API を呼び出してよい画面のアドレス。初期設定は画面の開発用サーバー（http://localhost:5173） |

## API

JSON の項目名は、画面の TypeScript に合わせて `accountNumber` のような形にしている。

| API | 内容 |
|---|---|
| `GET /api/me` | 自分の名前・アイコンと、口座の一覧（口座番号、支店名、支店番号、残高） |
| `GET /api/recipients` | 自分以外で口座を持つユーザーと、その口座の一覧。残高は返さない |
| `POST /api/transfers` | 送金する |
| `GET /api/history` | 自分が関わる送金・受け取り・請求の履歴を新しい順に返す |
| `GET /api/users` | 検証用。全ユーザーを口座と残高付きで返す。`ALLOW_USER_SWITCH=false` のときは 404 |
| `POST /api/billings` | 請求する。残高は動かさない |
| `GET /api/billings` | 自分宛ての未払いの請求の一覧。新しい順に、請求した人、もらう口座、金額、メッセージ、請求の日時、経過日数（`elapsedDays`、DBの時刻で満24時間ごとに1日）を返す |
| `POST /api/billings/<請求の id>/payment` | 請求を支払う |
| `POST /api/billings/<請求の id>/denial` | 自分宛ての未払い請求を拒否する。本文不要。成功時は 200 で `id` と `deniedAt` を返す。送金は発生しない |

どの API も、要求に `X-User-Id`（ユーザー id）が付いていて `ALLOW_USER_SWITCH` が `true` なら、そのユーザーとして処理する。付いていなければ `CURRENT_USER_ID` のユーザーとして処理する。`X-User-Id` がユーザー id の形式でない場合は 400、DB にいないユーザーの場合は `GET /api/me` が 404 を返す。

### 請求の依頼

```json
{
  "fromUserId": "00000000-0000-4000-8000-000000000001",
  "toBankAccountNumber": "1234567",
  "amount": 1000,
  "message": "忘年会代です！"
}
```

`fromUserId` はお金を払う相手、`toBankAccountNumber` は受け取る自分の口座である（自分の口座が1つなら省略できる）。`amount` と `message` の条件は送金と同じ。成功すると 201 を返し、`billing_history` に未払い（`transaction_history_id` が NULL）の行が追加される。

### 口座が複数ある場合の扱い

1人のユーザーが複数の口座を持てる。口座が1つの場合に口座を選ばずに済むよう、次のようにしている。

- 送金相手の口座：`GET /api/recipients` は相手ごとに口座の配列を返す。配列の要素が1つなら、画面は選択させずにその口座番号で送金を依頼できる。
- 送金元の口座：`POST /api/transfers` の `fromBankAccountNumber` は、自分の口座が1つなら省略できる。省略した場合はその口座から送金する。2つ以上あるのに省略すると `ACCOUNT_SELECTION_REQUIRED` で失敗する。

画面は、口座が1つでも送金元の口座番号を毎回指定して送金を依頼している。

### 履歴の取得

`GET /api/history?type=all&status=all` の形で呼び出す。取消は `deniedAt`、支払済の請求と送金・受け取りは `completedAt`、未払いの請求は `occurredAt` を使い、新しい順に返す。同じ日時の場合は id の昇順に並べる。

| 項目 | 値 |
|---|---|
| `type` | `all`（すべて）、`sent`（送金）、`received`（受け取り）、`billing`（請求）。省略すると `all` |
| `status` | `all`（すべて、既定）、`completed`（支払済）、`pending`（未払い）、`denied`（取消）。完了・未完了は送金と受け取りを残す。取消は拒否された請求のみ返す |

1件ごとに次の項目を返す。

| 項目 | 内容 |
|---|---|
| `type`、`direction` | `transfer` の `out` は送金、`in` は受け取り。`billing` の `out` は自分が請求した、`in` は自分が請求された |
| `amount`、`message` | 金額とメッセージ（なければ null） |
| `occurredAt` | 送金・受け取りは完了日時、請求は支払・取消後も元の請求日時 |
| `isCompleted`、`completedAt` | 請求が支払済か、支払われた日時。送金・受け取りは常に完了 |
| `deniedAt` | 請求を拒否した日時。取消以外は null |
| `counterpart` | 相手のユーザー（id、名前、アイコン） |
| `counterpartAccount` | 相手の口座。送金は送金先、受け取りは送金元、請求したものは相手が支払いに使った口座（未払いなら null）、請求されたものは支払先 |
| `myAccount` | 自分の口座。送金は送金元、受け取りは入金先、請求したものは受取口座、請求されたものは自分が支払いに使った口座（未払いなら null） |
| `billingId` | 送金・受け取りが請求への支払いの場合、その請求の id |

自分の別の口座への送金は、送金と受け取りの2件として返す。

### 送金の依頼

```json
{
  "toBankAccountNumber": "2000001",
  "fromBankAccountNumber": "1234567",
  "amount": 1000,
  "message": "ランチ代です！"
}
```

| 項目 | 条件 |
|---|---|
| `toBankAccountNumber` | 必須。数字7桁 |
| `fromBankAccountNumber` | 自分の口座が1つなら省略できる。数字7桁 |
| `amount` | 必須。1 以上 999,999,999 以下の整数。文字列の `"1000"` は受け付けない |
| `message` | 省略できる。50文字まで。空文字は NULL として保存する |

成功すると 201 を返す。応答には、取引履歴の id、送金元と送金先の口座番号、金額、メッセージ、送金が完了した日時（`completedAt`）、送金後の送金元の残高（`fromBalance`）が入る。

### 請求の支払いの依頼

```json
{ "fromBankAccountNumber": "1234567", "message": "あざす。" }
```

2つの項目の条件は送金の依頼と同じである。送金先と金額は請求の内容で決まるため、受け取らない。成功したときの応答は送金と同じである。支払いのメッセージは取引履歴に保存し、請求のメッセージは変えない。

### 失敗したときの応答

```json
{ "detail": { "code": "INSUFFICIENT_BALANCE", "message": "残高を超える金額は送金できません" } }
```

| 番号 | `code` | 原因 |
|---|---|---|
| 400 | `INSUFFICIENT_BALANCE` | 残高を超える金額 |
| 400 | `SAME_ACCOUNT` | 送金元と送金先が同じ口座 |
| 400 | `ACCOUNT_SELECTION_REQUIRED` | 自分の口座が複数あるのに送金元を指定していない |
| 403 | `NOT_OWN_ACCOUNT` | 自分の口座以外を送金元に指定した |
| 404 | `ACCOUNT_NOT_FOUND` | 口座が存在しない |
| 404 | `BILLING_NOT_FOUND` | 請求が存在しない、または自分宛ての請求ではない |
| 409 | `BILLING_ALREADY_PAID` | 支払済みの請求 |
| 409 | `BILLING_ALREADY_DENIED` | 取消済みの請求 |
| 422 | （FastAPI の形式） | 口座番号が7桁の数字でない、金額が範囲外、メッセージが51文字以上など |

## 表

| 表 | 内容 |
|---|---|
| `users` | ユーザー |
| `bank_account` | 口座。主キーは7桁の口座番号。1人が複数の口座を持てる |
| `transaction_history` | 取引履歴。お金の授受が完了した送金だけを記録する。`from_bank_account_number` が払う側、`to_bank_account_number` がもらう側 |
| `billing_history` | 請求履歴（「もらう」の請求）。`from_user_id` が払う人、`to_bank_account_number` がもらう口座 |

請求履歴の `transaction_history_id` があれば支払済、`denied_at` があれば取消、両方 NULL なら未払い。支払いと拒否は同じ請求をロックしてから状態を確認する。DB の CHECK 制約でも同時成立を防ぐ。`transaction_history_id` は UNIQUE のため、1つの取引を2つの請求の支払いとして記録することはできない。

払う人は複数の口座を持てるため、請求の時点では払う人の口座を決めず、支払い時に選んだ口座を取引履歴の `from_bank_account_number` に記録する。

次の3つは表をまたいだ確認のため DB の制約では防げない。`app/services/billing.py` の `pay_billing` で、請求の行をロックして未払いかを確かめ、送金先と金額は請求の内容を使って送金することで防いでいる。送金と支払済の記録は1つのトランザクションで行う。

- 同じ請求への2回目の支払い
- 請求額と支払額の一致
- 請求の払う人ともらう口座が、取引の送金元の口座の持ち主と送金先の口座に一致すること

## 送金処理

`app/services/transfer.py` で、次をすべて1つのトランザクションで行う。途中で失敗した場合はすべて取り消す。

1. 送金元と送金先の口座の行をロックし、送金元が自分の口座か、残高が足りるかを確認する
2. 送金元の残高を減らし、送金先の残高を増やす
3. 取引履歴を追加する

取引履歴はお金の授受が完了した送金だけを記録する。途中で失敗した送金は取引履歴に残らない。

同じ口座への送金が同時に来た場合は、先にロックした処理が終わるまで後の処理が待つため、残高がマイナスにならない。口座の行は口座番号の小さい順にロックし、A から B と B から A の送金が同時に来ても互いに待ち続けないようにしている。

## テスト

テストは `share_cash_test` という別の DB を使い、テストのたびに表を作り直す。開発用の DB（`share_cash`）のデータは変わらない。PostgreSQL を起動した状態で、`backend` フォルダで次を実行する。

```
pytest
```

テスト用の DB の接続先は環境変数 `TEST_DATABASE_URL` で変えられる。テスト用の DB には `01_schema.sql` と `02_seed.sql` だけを入れ、`03_sample_history.sql` は入れない。`tests/test_api.py` で次を確かめている。

- 自分の情報、送金相手の一覧（自分を含まない、残高を返さない、口座が複数ある相手）
- 送金の成功（残高の移動、取引履歴の記録、全額の送金、メッセージの空欄と50文字、送金元の指定、自分の別の口座への送金）
- 送金の失敗（残高超過、不正な金額・口座番号・メッセージ、存在しない口座、同じ口座、送金元の未指定、他人の口座）と、失敗時に残高と履歴が変わらないこと
- DB の制約（残高のマイナス、空文字のメッセージ、6桁の口座番号）
- 請求履歴の制約（SQL で直接書き込んで確かめる。未払いの請求の作成と取引とのつなぎ込み、1つの取引を2つの請求に使えないこと、未払いの請求を複数作れること、金額・メッセージ・存在しないユーザーや口座や取引の拒否）
- 同時送金（残高 5,000円から 1,000円を10件同時に送ると5件だけ成功する、相互の送金40件が止まらずに終わる）

`tests/test_history.py` で、履歴の API について次を確かめている。

- 4種類（送金、受け取り、請求した、請求された）の項目の内容と、新しい順の並び
- 支払済の請求で、支払いに使われた口座と支払日時が返ること。請求への支払いの送金に請求の id が付くこと
- 種類と状態の絞り込み。`all` で状態を指定すると請求の行だけが絞り込まれること
- 不正な絞り込みの値の拒否、ほかのユーザーどうしの履歴が含まれないこと、複数口座のときにどの口座を使ったかが返ること

`tests/test_user_switch.py` で、検証用のユーザー切り替えについて次を確かめている。

- `GET /api/users` が口座を持たないユーザーも含めて全員を返すこと
- `X-User-Id` で、自分の情報、送金相手の一覧、送金の送金元、履歴が切り替わること。切り替えたユーザーでも他人の口座からは送金できないこと
- 送金した側と受け取った側の履歴に、同じ送金がそれぞれ送金と受け取りとして出ること
- 不正な形式の id は 400、DB にいないユーザーは 404 になること
- `ALLOW_USER_SWITCH=false` のときは `X-User-Id` が無視され、`GET /api/users` が 404 になること

`tests/test_billings.py` では、テストの中でサンプルさん宛ての未払いの請求2件を入れ、請求の一覧と、請求の支払い（残高の移動、支払済の記録、二重の支払い、残高不足、他人宛ての請求、同じ請求への同時の支払い）を確かめている。

## ファイル構成

| ファイル | 内容 |
|---|---|
| `requirements.txt` | 使う部品と版 |
| `.env.example` | 設定の見本。`.env` にコピーして使う |
| `app/main.py` | API サーバーの起動、画面からの通信の許可、送金の失敗時の応答の形式、各 API の登録 |
| `app/config.py` | `.env` の設定の読み込み |
| `app/db.py` | PostgreSQL への接続の貸し出しと、操作している自分の id の取得（`X-User-Id` または `CURRENT_USER_ID`） |
| `app/schemas.py` | API が受け取る JSON と返す JSON の形と条件 |
| `app/routers/me.py` | `GET /api/me` |
| `app/routers/recipients.py` | `GET /api/recipients` |
| `app/routers/transfers.py` | `POST /api/transfers` |
| `app/routers/billings.py` | `GET /api/billings`、`POST /api/billings/<請求の id>/payment` |
| `app/routers/users.py` | `GET /api/users`（検証用） |
| `app/routers/history.py` | `GET /api/history`。取引履歴と請求履歴を4種類に分けてまとめる SQL を持つ |
| `app/services/transfer.py` | 送金処理と、失敗の種類 |
| `app/services/billing.py` | 請求の一覧の取得と、請求の支払い |
| `tests/conftest.py` | テスト用の DB の準備 |
| `tests/test_api.py` | API、送金処理、請求履歴の制約のテスト |
| `tests/test_history.py` | 履歴の API のテスト |
| `tests/test_user_switch.py` | 検証用のユーザー切り替えのテスト |
| `tests/test_billings.py` | 請求の一覧と支払いのテスト |

表の定義と初期データは、リポジトリ直下の `db/init` に置いている。

| ファイル | 内容 |
|---|---|
| `db/init/01_schema.sql` | `users`、`bank_account`、`transaction_history`（取引履歴）、`billing_history`（請求履歴）の表の定義、制約、索引 |
| `db/init/02_seed.sql` | 初期データ。「サンプル」さん（口座 1234567、残高 5,000円）と送金相手18人（口座 2000001〜2000018、残高 10,000円）。全員1口座。テストはこの状態から始める |
| `db/init/03_sample_history.sql` | 画面で履歴と請求を確かめるためのデータ。テストでは読み込まない。サンプルさんの送金3件、受け取り2件、請求した2件（支払済1件、未払い1件）、請求された4件（支払済1件、未払い3件。うち2件はオニクさんとサカナさんからの請求で、`tests/test_billings.py` も同じ2件を使う）。取引に合わせて残高を更新するため、DB を作った直後のサンプルさんの残高は 6,900円 になる |
