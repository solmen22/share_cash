import type { PaymentLink } from '../types'
import { request } from './client'
import type { SendMoneyResult } from './transfer'

export function createPaymentLink(body: {
  toBankAccountNumber: string
  amount: number
  message: string
}): Promise<PaymentLink> {
  return request<PaymentLink>('/payment-links', { method: 'POST', body: JSON.stringify(body) })
}

export function fetchPaymentLink(id: string): Promise<PaymentLink> {
  return request<PaymentLink>(`/payment-links/${encodeURIComponent(id)}`)
}

export async function cancelPaymentLink(id: string): Promise<void> {
  await request<null>(`/payment-links/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function payPaymentLink(
  id: string,
  fromBankAccountNumber: string,
  message: string,
): Promise<SendMoneyResult> {
  return request<SendMoneyResult>(`/payment-links/${encodeURIComponent(id)}/payment`, {
    method: 'POST',
    body: JSON.stringify({ fromBankAccountNumber, message }),
  })
}
