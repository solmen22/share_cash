const AMOUNT_MAX_DIGITS = 9

// 全角数字を半角にし、数字以外と先頭の0を取り除く
export function toDigits(value: string): string {
  return value
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[^0-9]/g, '')
    .replace(/^0+/, '')
    .slice(0, AMOUNT_MAX_DIGITS)
}
