import type { Billing } from '../types'
import { request } from './client'
import type { SendMoneyResult } from './transfer'

// ---- 請求の作成（KITAMURA さん）

export type CreateBillingRequest = {
  // 請求先（お金を払う人）のユーザー id
  fromUserId: string
  // 受け取る自分の口座
  toBankAccountNumber: string
  amount: number
  message: string
}

// 作成した請求（POST /api/billings の応答）。自分宛ての未払いの請求（types.ts の Billing）とは別の形
export type CreatedBilling = {
  id: string
  fromUserId: string
  toBankAccountNumber: string
  amount: number
  message: string | null
  createdAt: string
}

export function createBilling({ message, ...rest }: CreateBillingRequest): Promise<CreatedBilling> {
  return request<CreatedBilling>('/billings', {
    method: 'POST',
    body: JSON.stringify({ ...rest, message: message === '' ? null : message }),
  })
}

// ---- 自分宛ての請求の一覧と支払い（Tanaka さん）

// 自分宛ての未払いの請求の一覧。新しい順
export function fetchBillings(): Promise<Billing[]> {
  return request<Billing[]>('/billings')
}

export function denyBilling(billingId: string): Promise<{ id: string; deniedAt: string }> {
  return request(`/billings/${billingId}/denial`, { method: 'POST' })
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
