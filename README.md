# share_cash

個人間送金アプリ。スマートフォンの画面幅に合わせた Web アプリとして作成している。画面は `frontend`、API サーバーは `backend`（Python、FastAPI）、DB は PostgreSQL で、表の定義と初期データは `db/init` にある。画面と API サーバーはまだつないでいない。API サーバーと DB の起動方法、API の仕様は `backend/README.md` に記載した。

## コマンド

`frontend` フォルダで実行する。初回は `npm install` で部品をインストールする。

| コマンド | 内容 |
|---|---|
| `npm run dev` | 開発用サーバーを起動する。http://localhost:5173 で表示され、保存すると画面に反映される |
| `npm run dev -- --host` | 同じ Wi-Fi のスマートフォンから表示できるように起動する。表示される `Network:` のアドレスを開く |
| `npm run build` | 型を検査し、公開用のファイルを `dist` に出力する |
| `npm run lint` | oxlint でコードを検査する |

## 画面と URL

画面は URL の `#` 以降で切り替えている。切り替えは `frontend/src/App.tsx` で行う。

| URL | 画面 | ファイル |
|---|---|---|
| `#`（なし） | ホーム | `screens/HomeScreen.tsx` |
| `#send` | 送金先一覧 | `screens/SendScreen.tsx` |
| `#send/<相手のid>` | 送金（金額とメッセージの入力） | `screens/TransferScreen.tsx` |
| `#request/<請求のid>` | 請求の詳細 | `screens/RequestDetailScreen.tsx` |
| `#request/<請求のid>/pay` | 請求の支払い（メッセージの入力） | `screens/RequestPaymentScreen.tsx` |
| `#complete` | 送金完了 | `screens/TransferCompleteScreen.tsx` |

ホームの「もらう」「履歴」ボタンは、押すとブラウザの開発者ツールに文字を出すだけで、画面はまだない。

## 送金画面の仕様

- 送金額は1円以上かつ残高以下のときだけ送金ボタンを押せる。残高を超えるとエラーを表示する。
- 全角数字は半角に変換し、3桁ごとにカンマを付けて表示する。
- メッセージは任意で、50文字までとした。
- 送金後は完了画面へ移り、ブラウザの戻る操作では送金画面に戻らない。
- 完了画面を開いたまま再読み込みすると、送金結果が失われるためホームを表示する。

## ファイル構成

`frontend/node_modules`（`npm install` で入る部品）と `frontend/dist`（`npm run build` の出力）は Git の管理対象外で、自動で生成されるため載せていない。

### リポジトリ直下

| ファイル | 内容 |
|---|---|
| `README.md` | このファイル |
| `.vscode/extensions.json` | VS Code でリポジトリを開いたときに、Oxc 拡張機能（oxlint のエディタ用拡張）を入れるよう案内する設定 |
| `compose.yaml` | 開発用の PostgreSQL を Docker Compose で起動する設定 |
| `db/init/` | 表の定義（`01_schema.sql`）と初期データ（`02_seed.sql`） |
| `backend/` | API サーバー。ファイルの説明は `backend/README.md` に記載した |

### frontend

アプリ全体の設定ファイルを置いている。

| ファイル | 内容 |
|---|---|
| `package.json` | 使う部品（React、Vite、TypeScript、oxlint）の一覧と、`npm run dev` などのコマンドの定義 |
| `package-lock.json` | インストールした部品の正確な版の記録。`npm install` で自動更新されるため、手で編集しない。全員が同じ版を入れるために Git に含めている |
| `index.html` | ブラウザが最初に読み込むページ。`<div id="root">` に React が画面を描画する。ページの言語（`ja`）とタブの名前（share_cash）もここで指定している |
| `vite.config.ts` | Vite の設定。React を使うための設定だけが入っている |
| `tsconfig.json` | TypeScript の設定の入口。`tsconfig.app.json` と `tsconfig.node.json` を読み込むだけで、設定は持たない |
| `tsconfig.app.json` | `src` 以下の画面のコードに対する型検査の設定 |
| `tsconfig.node.json` | `vite.config.ts` に対する型検査の設定 |
| `.oxlintrc.json` | oxlint の検査規則。React の決まりごと（フックの呼び方など）を検査する |
| `.gitignore` | Git に含めないファイルの指定（`node_modules`、`dist`、ログなど） |
| `README.md` | Vite のひな形に付いてきた英語の説明で、このアプリの内容ではない |
| `public/favicon.svg` | ブラウザのタブに表示するアイコン。Vite のひな形のまま |

### frontend/src

画面全体に関わるファイルを置いている。

| ファイル | 内容 |
|---|---|
| `main.tsx` | React を起動し、`App` を `index.html` の `<div id="root">` に描画する |
| `App.tsx` | URL の `#` 以降を読み取り、表示する画面を切り替える。自分の残高と、直前の送金結果（相手・金額・メッセージ・完了日時）もここで保持し、各画面に渡す |
| `index.css` | アプリ全体の色、文字、画面幅（最大 430px で中央寄せ）、共通ボタン（`primary-button`、`secondary-button`）の見た目 |
| `formatDateTime.ts` | 日時を日本時間の「2026/12/22 00:05」の形にする |
| `types.ts` | 型の定義。`User` は自分の情報（名前、アイコン、支店名、支店番号、口座番号、残高）、`Recipient` は送金相手の情報（id、名前、アイコン、口座）、`TransactionHistory` は DB の `transaction_history` の1行、`PaymentRequest` は自分宛ての請求（履歴の1行に、請求してきた相手の情報を付けたもの） |

### frontend/src/screens

画面ごとに `.tsx`（構成と処理）と `.css`（見た目）を1組で置いている。

| ファイル | 内容 |
|---|---|
| `HomeScreen.tsx`、`.css` | ホーム画面。自分のアイコン・名前・口座、残高、「送る」「もらう」「履歴」ボタン、自分宛ての請求の一覧を表示する |
| `SendScreen.tsx`、`.css` | 送金先一覧。送金相手をアイコン付きで並べ、選んだ相手を `App.tsx` に渡す |
| `TransferScreen.tsx`、`.css` | 送金画面。選んだ相手、残高、送金額とメッセージの入力欄、送金ボタンを表示する。入力の検査（残高超過、0円）と送金ボタンの無効化もここで行い、送金処理は `api/transfer.ts` の `sendMoney` を呼ぶ |
| `RequestDetailScreen.tsx`、`.css` | 請求の詳細画面。請求の日時、請求してきた相手、請求額、メッセージと「支払う」ボタンを表示する |
| `RequestPaymentScreen.tsx`、`.css` | 請求の支払い画面。自分の口座と残高、支払う相手、送金額、メッセージの入力欄、スライド式の支払うボタンを表示する。残高が足りない場合は支払えない。メッセージ欄の見た目は `TransferScreen.css` を使う |
| `TransferCompleteScreen.tsx`、`.css` | 送金完了画面。完了した日時、相手・金額・メッセージと「ホームに戻る」ボタンを表示する |

### frontend/src/components

複数の画面で使う部品を置いている。

| ファイル | 内容 | 使っている画面 |
|---|---|---|
| `ScreenHeader.tsx`、`.css` | 「< 戻る」ボタンとタイトルのヘッダー。見た目は `SendScreen.css` のヘッダーに揃えているため、どちらかを変える場合はもう一方も変える | 送金画面、請求の詳細画面、請求の支払い画面 |
| `SlideButton.tsx`、`.css` | つまみを右端まで動かすと実行されるボタン。誤タップを防ぐために使う。途中で離すと元の位置に戻る | 請求の支払い画面 |
| `RecipientCard.tsx`、`.css` | 送金相手のアイコンと名前を表示するカード。押したときの処理を渡すと、右端に矢印が付いた押せるカードになる | 送金画面、送金完了画面 |

### frontend/src/data

サーバーができるまでの仮データを置いている。

| ファイル | 内容 |
|---|---|
| `dummyUser.ts` | 自分の情報。名前「サンプル」、XX支店 123、口座番号 1234567、残高 5,000円 |
| `recipients.ts` | 送金相手18人。id は 1〜18 の連番。アイコンは `human1`〜`human6` を、ページを開くたびにランダムに割り当てる |
| `transactionHistory.ts` | 取引履歴4件。DB の `transaction_history` と同じ項目を持つ |
| `paymentRequests.ts` | 取引履歴から、自分宛ての未払いの請求（`from` が自分の口座で `isComplete` が false）を取り出す `getUnpaidRequests` |

### frontend/src/api

| ファイル | 内容 |
|---|---|
| `transfer.ts` | 送金処理 `sendMoney`。0.5秒待ってから、送金額が1円以上の整数か、残高以下かを確認し、送金後の残高と完了日時を返す。条件を満たさない場合は `TransferError` を投げる |

### frontend/src/assets/icons

配布されたアイコン画像。

| ファイル | 使っている場所 |
|---|---|
| `human1.png`〜`human6.png` | 自分（`human1`）と送金相手のアイコン |
| `wallet.png` | ホームの「残高」の横 |
| `arrow-right.png` | ホームの「送る」ボタン、スライド式ボタンのつまみ。「もらう」ボタンでは左右反転して使う |
| `chevron-right.png` | 戻るボタン（反転）、履歴ボタン、送金相手のカードと一覧の右端 |
| `approval.png` | 送金完了画面のチェックマーク |

## 仮の実装とサーバー接続時の変更箇所

| 箇所 | 現在の動作 | サーバー接続時の変更 |
|---|---|---|
| `data/dummyUser.ts` | 自分の情報を固定値で持つ | サーバーから取得する |
| `data/recipients.ts` | 送金相手を固定値で持つ | サーバーから取得する |
| `data/transactionHistory.ts`、`data/paymentRequests.ts` | 取引履歴を固定値で持ち、画面側で請求を絞り込む | 絞り込みをサーバー側で行い、結果を取得する |
| `api/transfer.ts` の `sendMoney` | 画面の中で残高を計算する | サーバーへの通信に置き換え、残高の確認はサーバー側で行う |
| `App.tsx` の残高 | React の状態として持つため、再読み込みで 5,000円 に戻る | サーバーの値を表示する |
