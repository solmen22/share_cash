export type User = {
  name: string
  iconUrl: string
  branchName: string
  branchCode: string
  accountNumber: string
  balance: number
}

// 送金相手の口座。残高は相手の情報なので持たない
export type RecipientAccount = {
  accountNumber: string
  branchName: string
  branchCode: string
}

// 送金相手。相手を選ぶ画面（手順2・3）から送金画面へこの形で渡す
export type Recipient = {
  id: string
  name: string
  iconUrl: string
  accounts: RecipientAccount[]
}

// DB の transaction_history の1行。from がお金を払う側、to がお金を受け取る側の口座
export type TransactionHistory = {
  id: string
  fromBankAccountNumber: string
  toBankAccountNumber: string
  amount: number
  // メッセージがない場合は null
  message: string | null
  createdAt: string
  // お金の移動が終わると true。請求されただけで未払いの間は false
  isComplete: boolean
}

// 自分宛ての請求。履歴の1行に、請求してきた相手（to の口座の持ち主）の情報を付けたもの
export type PaymentRequest = TransactionHistory & {
  requester: Recipient
}
