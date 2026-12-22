# share_cash API サーバー

Python（FastAPI）で作成した API サーバーである。データは PostgreSQL に保存する。画面（`frontend`）とはまだつないでいない。

## 起動

### PostgreSQL

Docker Desktop を起動した状態で、リポジトリ直下で次を実行する。

```
docker compose up -d
```

初回起動時に `db/init` の SQL が実行され、表の定義と初期データが入る。2回目以降の起動では実行されず、前回までのデータが残る。

| 操作 | コマンド |
|---|---|
| 停止する | `docker compose stop` |
| 初期データの状態に戻す | `docker compose down -v` の後に `docker compose up -d` |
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
| `CURRENT_USER_ID` | 操作している自分として扱うユーザーの id。ログイン機能ができるまでの仮の仕組みで、初期設定は「サンプル」さん |
| `CORS_ORIGINS` | API を呼び出してよい画面のアドレス。初期設定は画面の開発用サーバー（http://localhost:5173） |

## API

JSON の項目名は、画面の TypeScript に合わせて `accountNumber` のような形にしている。

| API | 内容 |
|---|---|
| `GET /api/me` | 自分の名前・アイコンと、口座の一覧（口座番号、支店名、支店番号、残高） |
| `GET /api/recipients` | 自分以外で口座を持つユーザーと、その口座の一覧。残高は返さない |
| `POST /api/transfers` | 送金する |

### 口座が複数ある場合の扱い

1人のユーザーが複数の口座を持てる。口座が1つの場合に口座を選ばずに済むよう、次のようにしている。

- 送金相手の口座：`GET /api/recipients` は相手ごとに口座の配列を返す。配列の要素が1つなら、画面は選択させずにその口座番号で送金を依頼できる。
- 送金元の口座：`POST /api/transfers` の `fromBankAccountNumber` は、自分の口座が1つなら省略できる。省略した場合はその口座から送金する。2つ以上あるのに省略すると `ACCOUNT_SELECTION_REQUIRED` で失敗する。

初期データは全員1口座のため、今の画面（口座を1つだけ扱う作り）はこの省略を使って接続できる。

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

成功すると 201 を返し、送金後の送金元の残高を `fromBalance` で返す。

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
| 422 | （FastAPI の形式） | 口座番号が7桁の数字でない、金額が範囲外、メッセージが51文字以上など |

## 送金処理

`app/services/transfer.py` で、次をすべて1つのトランザクションで行う。途中で失敗した場合はすべて取り消す。

1. 送金元と送金先の口座の行をロックし、送金元が自分の口座か、残高が足りるかを確認する
2. 送金履歴を `is_complete = false` で追加する
3. 送金元の残高を減らし、送金先の残高を増やす
4. 送金履歴を `is_complete = true` にする

同じ口座への送金が同時に来た場合は、先にロックした処理が終わるまで後の処理が待つため、残高がマイナスにならない。口座の行は口座番号の小さい順にロックし、A から B と B から A の送金が同時に来ても互いに待ち続けないようにしている。

## テスト

テストは `share_cash_test` という別の DB を使い、テストのたびに表を作り直す。開発用の DB（`share_cash`）のデータは変わらない。PostgreSQL を起動した状態で、`backend` フォルダで次を実行する。

```
pytest
```

テスト用の DB の接続先は環境変数 `TEST_DATABASE_URL` で変えられる。`tests/test_api.py` で次を確かめている。

- 自分の情報、送金相手の一覧（自分を含まない、残高を返さない、口座が複数ある相手）
- 送金の成功（残高の移動、履歴の `is_complete`、全額の送金、メッセージの空欄と50文字、送金元の指定、自分の別の口座への送金）
- 送金の失敗（残高超過、不正な金額・口座番号・メッセージ、存在しない口座、同じ口座、送金元の未指定、他人の口座）と、失敗時に残高と履歴が変わらないこと
- DB の制約（残高のマイナス、空文字のメッセージ、6桁の口座番号）
- 同時送金（残高 5,000円から 1,000円を10件同時に送ると5件だけ成功する、相互の送金40件が止まらずに終わる）

## ファイル構成

| ファイル | 内容 |
|---|---|
| `requirements.txt` | 使う部品と版 |
| `.env.example` | 設定の見本。`.env` にコピーして使う |
| `app/main.py` | API サーバーの起動、画面からの通信の許可、送金の失敗時の応答の形式、各 API の登録 |
| `app/config.py` | `.env` の設定の読み込み |
| `app/db.py` | PostgreSQL への接続の貸し出しと、操作している自分の id の取得 |
| `app/schemas.py` | API が受け取る JSON と返す JSON の形と条件 |
| `app/routers/me.py` | `GET /api/me` |
| `app/routers/recipients.py` | `GET /api/recipients` |
| `app/routers/transfers.py` | `POST /api/transfers` |
| `app/services/transfer.py` | 送金処理と、失敗の種類 |
| `tests/conftest.py` | テスト用の DB の準備 |
| `tests/test_api.py` | API と送金処理のテスト |

表の定義と初期データは、リポジトリ直下の `db/init` に置いている。

| ファイル | 内容 |
|---|---|
| `db/init/01_schema.sql` | `users`、`bank_account`、`transaction_history` の表の定義、制約、索引 |
| `db/init/02_seed.sql` | 初期データ。「サンプル」さん（口座 1234567、残高 5,000円）と送金相手18人（口座 2000001〜2000018、残高 10,000円）。全員1口座 |
