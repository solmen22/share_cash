import type { Billing } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { formatDateTime, yen } from '../format'
import './BillingDetailScreen.css'

type Props = {
  billing: Billing
  onBack: () => void
  onPay: () => void
}

export function BillingDetailScreen({ billing, onBack, onPay }: Props) {
  const { requester, amount, message, createdAt } = billing

  return (
    <main className="billing-detail">
      <ScreenHeader title="請求の詳細" onBack={onBack} />

      <div className="billing-detail-body">
        <time className="billing-detail-date" dateTime={createdAt}>
          {formatDateTime(createdAt)}
        </time>

        <div className="billing-detail-requester">
          <img src={requester.iconUrl} alt="" />
          <p>
            {requester.name}
            <small>さんから</small>
          </p>
        </div>

        <section>
          <h2>請求額</h2>
          <p className="billing-detail-amount">
            {yen.format(amount)}
            <span>円</span>
          </p>
        </section>

        <section>
          <h2>メッセージ</h2>
          <p className="billing-detail-message">{message ?? 'メッセージはありません'}</p>
        </section>

        <button type="button" className="primary-button billing-detail-pay" onClick={onPay}>
          支払う
        </button>
      </div>
    </main>
  )
}
