import type { Billing } from '../types'
import { request } from './client'
import type { SendMoneyResult } from './transfer'

// 自分宛ての未払いの請求の一覧。新しい順
export function fetchBillings(): Promise<Billing[]> {
  return request<Billing[]>('/billings')
}

export type PayBillingRequest = {
  billingId: string
  fromBankAccountNumber: string
  message: string
}

// 請求を支払う。送金先と金額は、API サーバーが請求の内容から決める
export function payBilling({
  billingId,
  fromBankAccountNumber,
  message,
}: PayBillingRequest): Promise<SendMoneyResult> {
  return request<SendMoneyResult>(`/billings/${billingId}/payment`, {
    method: 'POST',
    // メッセージが空欄の場合は null を送り、DB に NULL で保存させる
    body: JSON.stringify({ fromBankAccountNumber, message: message === '' ? null : message }),
  })
}
