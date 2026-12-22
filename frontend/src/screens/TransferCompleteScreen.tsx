import type { Recipient } from '../types'
import { RecipientCard } from '../components/RecipientCard'
import approval from '../assets/icons/approval.png'
import { formatDateTime } from '../formatDateTime'
import './TransferCompleteScreen.css'

type Props = {
  recipient: Recipient
  amount: number
  message: string
  completedAt: string
  onHome: () => void
}

const yen = new Intl.NumberFormat('ja-JP')

export function TransferCompleteScreen({
  recipient,
  amount,
  message,
  completedAt,
  onHome,
}: Props) {
  return (
    <main className="transfer-complete">
      <img className="transfer-complete-icon" src={approval} alt="" />
      <h1 className="transfer-complete-title">送金が完了しました</h1>
      <time className="transfer-complete-date" dateTime={completedAt}>
        {formatDateTime(completedAt)}
      </time>

      <section className="transfer-complete-detail">
        <RecipientCard recipient={recipient} />
        <p className="transfer-complete-amount">
          {yen.format(amount)}
          <span>円</span>
        </p>
        {message && <p className="transfer-complete-message">{message}</p>}
      </section>

      <button type="button" className="secondary-button transfer-complete-home" onClick={onHome}>
        ホームに戻る
      </button>
    </main>
  )
}
