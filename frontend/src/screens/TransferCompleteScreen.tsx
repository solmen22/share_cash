import type { Recipient } from '../types'
import { RecipientCard } from '../components/RecipientCard'
import { formatDateTime, yen } from '../format'
import approval from '../assets/icons/approval.png'
import './TransferCompleteScreen.css'

type Props = {
  recipient: Recipient
  amount: number
  message: string | null
  completedAt: string
  // 口座が複数ある場合に、どの口座の間で送金したかを表示する。1つしかない場合は null
  fromAccountLabel: string | null
  toAccountLabel: string | null
  onHome: () => void
}

export function TransferCompleteScreen({
  recipient,
  amount,
  message,
  completedAt,
  fromAccountLabel,
  toAccountLabel,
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
        {(fromAccountLabel || toAccountLabel) && (
          <dl className="transfer-complete-accounts">
            {fromAccountLabel && (
              <>
                <dt>送金元</dt>
                <dd>{fromAccountLabel}</dd>
              </>
            )}
            {toAccountLabel && (
              <>
                <dt>送金先</dt>
                <dd>{toAccountLabel}</dd>
              </>
            )}
          </dl>
        )}
        {message && <p className="transfer-complete-message">{message}</p>}
      </section>

      <button type="button" className="secondary-button transfer-complete-home" onClick={onHome}>
        ホームに戻る
      </button>
    </main>
  )
}
