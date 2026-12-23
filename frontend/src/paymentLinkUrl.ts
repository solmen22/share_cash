// 相手に送る URL。今開いている画面のアドレスを使う
export function paymentLinkUrl(id: string): string {
  return `${window.location.origin}${window.location.pathname}#link/${id}`
}
