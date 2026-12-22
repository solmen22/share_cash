import { request } from './client'

export type SendMoneyRequest = {
  fromBankAccountNumber: string
  toBankAccountNumber: string
  amount: number
  message: string
}

export type SendMoneyResult = {
  id: string
  fromBankAccountNumber: string
  toBankAccountNumber: string
  amount: number
  message: string | null
  completedAt: string
  // 送金後の送金元口座の残高
  fromBalance: number
}

// 送金する。残高の確認と残高の移動は API サーバーが行う
export function sendMoney({ message, ...rest }: SendMoneyRequest): Promise<SendMoneyResult> {
  return request<SendMoneyResult>('/transfers', {
    method: 'POST',
    // メッセージが空欄の場合は null を送り、DB に NULL で保存させる
    body: JSON.stringify({ ...rest, message: message === '' ? null : message }),
  })
}
