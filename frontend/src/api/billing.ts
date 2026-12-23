import { request } from './client'

export type CreateBillingRequest = {
  // 請求先（お金を払う人）のユーザー id
  fromUserId: string
  // 受け取る自分の口座
  toBankAccountNumber: string
  amount: number
  message: string
}

export type Billing = {
  id: string
  fromUserId: string
  toBankAccountNumber: string
  amount: number
  message: string | null
  createdAt: string
}

export function createBilling({ message, ...rest }: CreateBillingRequest): Promise<Billing> {
  return request<Billing>('/billings', {
    method: 'POST',
    body: JSON.stringify({ ...rest, message: message === '' ? null : message }),
  })
}
