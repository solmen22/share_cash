import type { Recipient } from '../types'
import human2 from '../assets/icons/human2.png'
import human3 from '../assets/icons/human3.png'
import human4 from '../assets/icons/human4.png'

// サーバーとつなぐまでの仮データ
export const dummyRecipients: Recipient[] = [
  { id: 'user-002', name: '山田', iconUrl: human2 },
  { id: 'user-003', name: '佐藤', iconUrl: human3 },
  { id: 'user-004', name: '鈴木', iconUrl: human4 },
]
