import type { RecipientAccount } from './types'

export const yen = new Intl.NumberFormat('ja-JP')

// 口座の表示。例：XX支店123 1234567
export function formatAccount(account: RecipientAccount): string {
  return `${account.branchName}${account.branchCode} ${account.accountNumber}`
}
