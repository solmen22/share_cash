import type { Recipient } from '../types'
import { RecipientCard } from '../components/RecipientCard'
import approval from '../assets/icons/approval.png'
import './RequestCompleteScreen.css'

type Props = {
  recipient: Recipient
  amount: number
  message: string
  // DB接続後はtransaction_history.created_atをAPIから受け取って表示する
  requestedAt: string
  onHome: () => void
}

const yen = new Intl.NumberFormat('ja-JP')

function formatRequestedAt(value: string): string {
  const date = new Date(value)
  const pad = (number: number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function RequestCompleteScreen({
  recipient,
  amount,
  message,
  requestedAt,
  onHome,
}: Props) {
  return (
    <main className="request-complete">
      <img className="request-complete-icon" src={approval} alt="" />
      <h1 className="request-complete-title">請求が完了しました</h1>
      <p className="request-complete-time">
        <time dateTime={requestedAt}>{formatRequestedAt(requestedAt)}</time>
      </p>

      <section className="request-complete-detail">
        <RecipientCard recipient={recipient} />
        <p className="request-complete-amount">
          {yen.format(amount)}
          <span>円</span>
        </p>
        {message && <p className="request-complete-message">{message}</p>}
      </section>

      <button
        type="button"
        className="secondary-button request-complete-home"
        onClick={onHome}
      >
        ホームに戻る
      </button>
    </main>
  )
}
