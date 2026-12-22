// 日時を日本時間の「2026/12/22 00:05」の形にする
const dateTime = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function formatDateTime(isoString: string): string {
  return dateTime.format(new Date(isoString))
}
