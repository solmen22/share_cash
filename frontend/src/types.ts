// API（backend）が返す JSON の形

export type Account = {
  accountNumber: string
  branchName: string
  branchCode: string
  balance: number
}

// 自分の情報。口座は1つ以上持てる
export type Me = {
  id: string
  name: string
  iconUrl: string
  accounts: Account[]
}

// 検証用のユーザー選択画面に出すユーザー
export type DevUser = Me

// 送金相手の口座。残高は持たない
export type RecipientAccount = Omit<Account, 'balance'>

// 送金相手。口座は1つ以上持てる
export type Recipient = {
  id: string
  name: string
  iconUrl: string
  accounts: RecipientAccount[]
}

// 履歴に表示する口座。残高は含まない
export type AccountSummary = RecipientAccount

// 履歴の絞り込み。sent は送金、received は受け取り、billing は請求
export type HistoryType = 'all' | 'sent' | 'received' | 'billing'
// 請求の状態の絞り込み。completed は支払済、pending は未払い、denied は取消
export type BillingStatus = 'all' | 'completed' | 'pending' | 'denied'

export type HistoryItem = {
  // transfer は送金・受け取り、billing は請求
  type: 'transfer' | 'billing'
  // transfer の out は送金、in は受け取り。billing の out は自分が請求した、in は自分が請求された
  direction: 'out' | 'in'
  id: string
  amount: number
  message: string | null
  // transfer は完了日時、billing は請求日時
  occurredAt: string
  // 請求が支払済か。transfer は常に true
  isCompleted: boolean
  // billing は支払われた日時。未払いなら null
  completedAt: string | null
  // 未払いのリンクでの請求は、払う人が決まっていないため null
  // 拒否した請求の取消日時。送金・受け取り・未払い・支払済なら null
  deniedAt: string | null
  counterpart: { id: string; name: string; iconUrl: string } | null
  // 相手の口座。transfer の out は送金先、in は送金元。
  // billing の out は相手が支払いに使った口座（未払いなら null）、in は請求の受取口座（支払先）
  counterpartAccount: AccountSummary | null
  // 自分の口座。transfer の out は送金元、in は入金先。
  // billing の out は請求の受取口座、in は自分が支払いに使った口座（未払いなら null）
  myAccount: AccountSummary | null
  // transfer が請求への支払いの場合、その請求の id
  billingId: string | null
  // リンクでの請求の場合、そのリンクの id
  linkId: string | null
}

// 自分宛ての未払いの請求
export type Billing = {
  id: string
  // 請求した人
  requester: Omit<Recipient, 'accounts'>
  // 支払ったお金が入る、請求した人の口座
  toAccount: RecipientAccount
  amount: number
  message: string | null
  createdAt: string
  elapsedDays: number
}

// 請求リンクの内容
export type PaymentLink = {
  id: string
  // 請求した人
  requester: Omit<Recipient, 'accounts'>
  // 支払ったお金が入る、請求した人の口座
  toAccount: RecipientAccount
  amount: number
  message: string | null
  createdAt: string
  expiresAt: string
  // 自分が発行したリンクか
  isOwn: boolean
  isPaid: boolean
}
