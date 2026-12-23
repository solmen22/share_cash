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

// 送金相手の口座。残高は持たない
export type RecipientAccount = Omit<Account, 'balance'>

// 送金相手。口座は1つ以上持てる
export type Recipient = {
  id: string
  name: string
  iconUrl: string
  accounts: RecipientAccount[]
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
}
