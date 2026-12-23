import type { BillingStatus, HistoryItem, HistoryType } from '../types'
import { request } from './client'

// 履歴を新しい順に取得する。status は請求の行だけを絞り込む
export function fetchHistory(type: HistoryType, status: BillingStatus): Promise<HistoryItem[]> {
  const params = new URLSearchParams({ type, status })
  return request<HistoryItem[]>(`/history?${params}`)
}
