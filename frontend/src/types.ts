export type User = {
  name: string
  iconUrl: string
  branchName: string
  branchCode: string
  accountNumber: string
  balance: number
}

// 送金・請求相手。DBのusersとbank_accountを画面用にまとめた形で、
// accountNumberはtransaction_historyの口座番号として使う
export type Recipient = {
  id: string
  name: string
  iconUrl: string
  accountNumber: string
}
