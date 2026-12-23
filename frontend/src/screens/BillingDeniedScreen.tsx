import { RecipientCard } from '../components/RecipientCard'
import { formatDateTime, yen } from '../format'
import type { Billing } from '../types'
import './TransferCompleteScreen.css'

type Props = {
  billing: Billing
  deniedAt: string
  onHome: () => void
}

export function BillingDeniedScreen({ billing, deniedAt, onHome }: Props) {
  return (
    <main className="transfer-complete">
      <span className="transfer-complete-icon billing-denied-icon" aria-hidden="true" />
      <h1 className="transfer-complete-title">請求を拒否しました</h1>
      <time className="transfer-complete-date" dateTime={deniedAt}>
        取消日時　{formatDateTime(deniedAt)}
      </time>
      <section className="transfer-complete-detail">
        <RecipientCard recipient={billing.requester} />
        <p className="transfer-complete-amount">
          {yen.format(billing.amount)}<span>円</span>
        </p>
      </section>
      <button type="button" className="secondary-button transfer-complete-home" onClick={onHome}>
        ホームに戻る
      </button>
    </main>
  )
}
