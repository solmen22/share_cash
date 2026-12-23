# share_cash

個人間送金アプリ。スマートフォンの画面幅に合わせた Web アプリとして作成している。画面は `frontend`、API サーバーは `backend`（Python、FastAPI）、DB は PostgreSQL で、表の定義と初期データは `db/init` にある。画面は API サーバーから自分の情報、送金相手の一覧、自分宛ての請求を取得し、送金と請求の支払いを API サーバーに依頼する。API サーバーと DB の起動方法、API の仕様は `backend/README.md` に記載した。

## コマンド

画面を表示するには、先に `backend/README.md` の手順で PostgreSQL と API サーバー（http://localhost:8000）を起動しておく。API サーバーが止まっていると、画面には読み込みの失敗と「もう一度読み込む」ボタンが表示される。

以下は `frontend` フォルダで実行する。初回は `npm install` で部品をインストールする。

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
| `#send/<相手のユーザー id>` | 送金（口座の選択、金額とメッセージの入力） | `screens/TransferScreen.tsx` |
| `#billing/<請求の id>` | 請求の詳細 | `screens/BillingDetailScreen.tsx` |
| `#billing/<請求の id>/pay` | 請求の支払い（メッセージの入力） | `screens/BillingPaymentScreen.tsx` |
| `#complete` | 送金完了（請求の支払いと共通） | `screens/TransferCompleteScreen.tsx` |

ホームの「もらう」「履歴」ボタンは、押すとブラウザの開発者ツールに文字を出すだけで、画面はまだない。

## 口座が複数ある場合の画面

1人のユーザーが複数の口座を持てる。口座が1つの場合は、どの画面にも口座の選択欄を表示しない。

- ホーム画面：自分の口座が2つ以上ある場合は口座の選択欄を表示し、選んだ口座の残高を表示する。選んだ口座は送金元の初期値になる。
- 送金画面：自分の口座が2つ以上ある場合は「送金元の口座」、相手の口座が2つ以上ある場合は「送金先の口座」の選択欄を表示する。送金先は誤送金を避けるため初期値を空にし、選ぶまで送金ボタンを押せない。
- 送金完了画面：口座が2つ以上ある側について、送金元・送金先の口座を表示する。

## 送金画面の仕様

- 送金額は1円以上かつ選んだ送金元の口座の残高以下のときだけ送金ボタンを押せる。残高を超えるとエラーを表示する。
- 画面での確認の後、API サーバーでも残高を確認する。画面を開いた後にほかの送金で残高が減っていた場合は、API サーバーが拒否し、送金画面にエラーを表示する。
- 全角数字は半角に変換し、3桁ごとにカンマを付けて表示する。
- メッセージは任意で、50文字までとした。
- 送金後は完了画面へ移り、ブラウザの戻る操作では送金画面に戻らない。
- 完了画面を開いたまま再読み込みすると、送金結果が失われるためホームを表示する。

## 請求の画面の仕様

- ホーム画面に、自分宛ての未払いの請求を新しい順に表示する。支払った請求は表示しなくなる。
- 金額と送金先は請求の内容で決まり、画面では変えられない。残高が足りない場合は支払えない。
- 誤タップを防ぐため、支払いはつまみを右端まで動かして実行する。
- 自分の口座が2つ以上ある場合は、支払い元の口座の選択欄を表示する。
- 請求を断る機能と、請求を作る機能（「もらう」）はまだない。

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
| `vite.config.ts` | Vite の設定。React を使う設定と、`/api` で始まる通信を API サーバー（http://localhost:8000）に転送する設定 |
| `tsconfig.json` | TypeScript の設定の入口。`tsconfig.app.json` と `tsconfig.node.json` を読み込むだけで、設定は持たない |
| `tsconfig.app.json` | `src` 以下の画面のコードに対する型検査の設定 |
| `tsconfig.node.json` | `vite.config.ts` に対する型検査の設定 |
| `.oxlintrc.json` | oxlint の検査規則。React の決まりごと（フックの呼び方など）を検査する |
| `.gitignore` | Git に含めないファイルの指定（`node_modules`、`dist`、ログなど） |
| `README.md` | Vite のひな形に付いてきた英語の説明で、このアプリの内容ではない |
| `public/favicon.svg` | ブラウザのタブに表示するアイコン。Vite のひな形のまま |
| `public/icons/human1.png`〜`human6.png` | 人物のアイコン。DB の `users.icon_url`（`/icons/human1.png` など）が指す画像で、ビルド時に名前を変えずにそのまま配信される |

### frontend/src

画面全体に関わるファイルを置いている。

| ファイル | 内容 |
|---|---|
| `main.tsx` | React を起動し、`App` を `index.html` の `<div id="root">` に描画する |
| `App.tsx` | 起動時に API から自分の情報、送金相手の一覧、自分宛ての請求を読み込み、URL の `#` 以降を読み取って表示する画面を切り替える。ホーム画面で選んだ口座と、直前の送金結果もここで保持し、各画面に渡す。送金後は自分の情報を読み込み直して残高を更新する |
| `index.css` | アプリ全体の色、文字、画面幅（最大 430px で中央寄せ）、共通ボタン（`primary-button`、`secondary-button`）の見た目 |
| `types.ts` | API が返す JSON の型。`Me` は自分の情報（id、名前、アイコン、口座の配列）、`Account` は自分の口座（口座番号、支店名、支店番号、残高）、`Recipient` は送金相手（id、名前、アイコン、口座の配列）、`RecipientAccount` は送金相手の口座（残高を含まない）、`Billing` は自分宛ての未払いの請求 |
| `format.ts` | 金額の3桁区切りと、口座の表示（例：XX支店123 1234567）、日時の表示（例：2026/12/22 00:05）の共通処理 |

### frontend/src/screens

画面ごとに `.tsx`（構成と処理）と `.css`（見た目）を1組で置いている。

| ファイル | 内容 |
|---|---|
| `HomeScreen.tsx`、`.css` | ホーム画面。自分のアイコン・名前・口座、残高、「送る」「もらう」「履歴」ボタン、自分宛ての請求の一覧を表示する。口座が2つ以上ある場合は口座の選択欄を表示する |
| `SendScreen.tsx`、`.css` | 送金先一覧。送金相手をアイコン付きで並べ、選んだ相手を `App.tsx` に渡す |
| `TransferScreen.tsx`、`.css` | 送金画面。選んだ相手、口座の選択欄（口座が2つ以上ある場合）、残高、送金額とメッセージの入力欄、送金ボタンを表示する。入力の検査（残高超過、0円、送金先の口座の未選択）と送金ボタンの無効化もここで行い、送金は `api/transfer.ts` の `sendMoney` で API に依頼する。API が拒否した場合はその理由を表示する |
| `TransferCompleteScreen.tsx`、`.css` | 送金完了画面。完了した日時、相手・金額・メッセージ、口座が2つ以上ある側の口座、「ホームに戻る」ボタンを表示する |
| `BillingDetailScreen.tsx`、`.css` | 請求の詳細画面。請求の日時、請求した人、請求額、メッセージ、「支払う」ボタンを表示する |
| `BillingPaymentScreen.tsx`、`.css` | 請求の支払い画面。自分の口座と残高、支払う相手、送金額、メッセージの入力欄、スライド式のボタンを表示し、`api/billing.ts` の `payBilling` で API に依頼する。入力欄の見た目は `TransferScreen.css` を使う |
| `StatusScreen.tsx`、`.css` | 読み込み中の表示と、読み込みに失敗したときのエラーと「もう一度読み込む」ボタンの表示 |

### frontend/src/components

複数の画面で使う部品を置いている。

| ファイル | 内容 | 使っている画面 |
|---|---|---|
| `ScreenHeader.tsx`、`.css` | 「< 戻る」ボタンとタイトルのヘッダー。見た目は `SendScreen.css` のヘッダーに揃えているため、どちらかを変える場合はもう一方も変える | 送金画面、請求の詳細画面、請求の支払い画面 |
| `SlideButton.tsx`、`.css` | つまみを右端まで動かすと実行されるボタン。途中で離すと元の位置に戻る。`disabled` で無効にできる | 請求の支払い画面 |
| `RecipientCard.tsx`、`.css` | 送金相手のアイコンと名前を表示するカード。押したときの処理を渡すと、右端に矢印が付いた押せるカードになる | 送金画面、送金完了画面 |

### frontend/src/api

API サーバーとの通信を置いている。

| ファイル | 内容 |
|---|---|
| `client.ts` | 通信の共通処理と、`fetchMe`（自分の情報）、`fetchRecipients`（送金相手の一覧）。API が失敗を返した場合や接続できなかった場合は、画面に表示する文言を持つ `ApiError` を投げる |
| `billing.ts` | 請求の一覧の取得 `fetchBillings` と、支払いの依頼 `payBilling` |
| `transfer.ts` | 送金の依頼 `sendMoney`。メッセージが空欄の場合は null を送る |

### frontend/src/assets/icons

配布されたアイコン画像のうち、画面の部品に使うもの。人物のアイコンは `public/icons` に置いている。

| ファイル | 使っている場所 |
|---|---|
| `wallet.png` | ホームの「残高」の横 |
| `arrow-right.png` | ホームの「送る」ボタン、スライド式ボタンのつまみ。「もらう」ボタンでは左右反転して使う |
| `chevron-right.png` | 戻るボタン（反転）、履歴ボタン、請求の一覧の右端、送金相手のカードと一覧の右端 |
| `approval.png` | 送金完了画面のチェックマーク |
