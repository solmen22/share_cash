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
})

// 日時の表示。例：2026/12/01 12:30（日本時間）
export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso))
}
