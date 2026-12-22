import human1 from '../assets/icons/human1.png'
import human2 from '../assets/icons/human2.png'
import human3 from '../assets/icons/human3.png'
import human4 from '../assets/icons/human4.png'
import human5 from '../assets/icons/human5.png'
import human6 from '../assets/icons/human6.png'

import type { Recipient } from '../types'

// 型は送金画面と共通にするため types.ts で定義している
export type { Recipient }

// サーバー連携までの仮データ。6人ごとに全種類の顔をランダムに割り当てる。
const names = [
  'オニク', 'サカナ', '佐藤 美咲', '田中 陽太', '鈴木 葵', '高橋 蓮',
  '伊藤 結衣', '渡辺 翔', '山本 紬', '中村 颯太', '小林 凛', '加藤 陽菜',
  '吉田 悠斗', '山田 楓', '松本 美月', '井上 湊', '木村 七海', '林 陸',
]
const icons = [human1, human2, human3, human4, human5, human6]
const available: string[] = []
// 支店の並びと口座番号は db/init/02_seed.sql と同じ
const branches = [
  { branchName: '本店', branchCode: '001' },
  { branchName: '東支店', branchCode: '101' },
  { branchName: '西支店', branchCode: '102' },
]

export const recipients: Recipient[] = names.map((name, index) => {
  if (!available.length) available.push(...icons)
  const [iconUrl] = available.splice(Math.floor(Math.random() * available.length), 1)
  const account = { accountNumber: String(2000001 + index), ...branches[index % branches.length] }
  return { id: String(index + 1), name, iconUrl, accounts: [account] }
})
