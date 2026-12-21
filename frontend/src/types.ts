export type User = {
  name: string
  iconUrl: string
  branchName: string
  branchCode: string
  accountNumber: string
  balance: number
}

// 送金相手。相手を選ぶ画面（手順2・3）から送金画面へこの形で渡す
export type Recipient = {
  id: string
  name: string
  iconUrl: string
}
