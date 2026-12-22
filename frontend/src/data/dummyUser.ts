import type { User } from '../types'
import human1 from '../assets/icons/human1.png'

// サーバーとつなぐまでの仮データ。口座番号と残高はDB初期データに合わせている
export const dummyUser: User = {
  name: 'テスト1',
  iconUrl: human1,
  branchName: 'XX支店',
  branchCode: '123',
  accountNumber: '1234567',
  balance: 5000,
}
