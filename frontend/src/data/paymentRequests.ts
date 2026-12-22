import type { PaymentRequest } from '../types'
import { recipients } from './recipients'
import { transactionHistory } from './transactionHistory'

// 自分宛ての未払いの請求を、新しい順に返す。サーバーができたら、この処理はサーバー側の SQL に置き換える
export function getUnpaidRequests(ownAccountNumber: string): PaymentRequest[] {
  return transactionHistory
    .filter((row) => row.fromBankAccountNumber === ownAccountNumber && !row.isComplete)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .flatMap((row) => {
      // 履歴には口座番号しかないため、口座番号から請求してきた相手の名前とアイコンを探す
      const requester = recipients.find(({ accounts }) =>
        accounts.some(({ accountNumber }) => accountNumber === row.toBankAccountNumber),
      )
      return requester ? [{ ...row, requester }] : []
    })
}
