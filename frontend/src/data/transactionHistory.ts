import type { TransactionHistory } from '../types'

// サーバーとつなぐまでの仮データ。DB の transaction_history と同じ項目を持つ
// 口座番号は 1234567 が自分、2000001〜2000018 が recipients.ts の相手（db/init/02_seed.sql と同じ）
export const transactionHistory: TransactionHistory[] = [
  // 自分宛ての未払いの請求。ホーム画面に表示される
  {
    id: '1',
    fromBankAccountNumber: '1234567',
    toBankAccountNumber: '2000001',
    amount: 5000,
    message: '忘年会代です',
    createdAt: '2026-12-22T00:05:00+09:00',
    isComplete: false,
  },
  {
    id: '2',
    fromBankAccountNumber: '1234567',
    toBankAccountNumber: '2000002',
    amount: 2000,
    message: null,
    createdAt: '2026-12-20T18:30:00+09:00',
    isComplete: false,
  },
  // 支払いが終わっているため、請求には表示されない
  {
    id: '3',
    fromBankAccountNumber: '1234567',
    toBankAccountNumber: '2000003',
    amount: 1000,
    message: 'ランチ代です',
    createdAt: '2026-12-18T12:40:00+09:00',
    isComplete: true,
  },
  // 自分から相手への請求（支払うのは相手）のため、表示されない
  {
    id: '4',
    fromBankAccountNumber: '2000004',
    toBankAccountNumber: '1234567',
    amount: 3000,
    message: 'タクシー代です',
    createdAt: '2026-12-17T23:10:00+09:00',
    isComplete: false,
  },
]
