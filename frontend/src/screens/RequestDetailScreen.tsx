import type { PaymentRequest } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { formatDateTime } from '../formatDateTime'
import './RequestDetailScreen.css'

type Props = {
  request: PaymentRequest
  onBack: () => void
  onPay: () => void
}

const yen = new Intl.NumberFormat('ja-JP')

export function RequestDetailScreen({ request, onBack, onPay }: Props) {
  const { requester, amount, message, createdAt } = request

  return (
    <main className="request-detail">
      <ScreenHeader title="請求の詳細" onBack={onBack} />

      <div className="request-detail-body">
        <time className="request-detail-date" dateTime={createdAt}>
          {formatDateTime(createdAt)}
        </time>

        <div className="request-detail-requester">
          <img src={requester.iconUrl} alt="" />
          <p>
            {requester.name}
            <small>さんから</small>
          </p>
        </div>

        <section>
          <h2>請求額</h2>
          <p className="request-detail-amount">
            {yen.format(amount)}
            <span>円</span>
          </p>
        </section>

        <section>
          <h2>メッセージ</h2>
          <p className="request-detail-message">{message ?? 'メッセージはありません'}</p>
        </section>

        <button type="button" className="primary-button request-detail-pay" onClick={onPay}>
          支払う
        </button>
      </div>
    </main>
  )
}
