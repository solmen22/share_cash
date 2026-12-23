import type { RecipientAccount } from './types'

export const yen = new Intl.NumberFormat('ja-JP')

// 口座の表示。例：XX支店123 1234567
export function formatAccount(account: RecipientAccount): string {
  return `${account.branchName}${account.branchCode} ${account.accountNumber}`
}

const dateTime = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// 日時を日本時間で表示する。例：2026/12/22 00:05
export function formatDateTime(isoString: string): string {
  return dateTime.format(new Date(isoString))
}
