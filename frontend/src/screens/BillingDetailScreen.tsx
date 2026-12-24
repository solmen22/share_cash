import { useRef, useState } from 'react'
import { denyBilling } from '../api/billing'
import { ApiError } from '../api/client'
import type { Billing } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { SlideButton } from '../components/SlideButton'
import { formatDateTime, yen } from '../format'
import './BillingDetailScreen.css'

type Props = {
  billing: Billing
  onBack: () => void
  onPay: () => void
  onDenied: (deniedAt: string) => void
}

function BillingSummary({ billing }: { billing: Billing }) {
  const { requester, amount, message } = billing
  return (
    <>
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
    </>
  )
}

export function BillingDetailScreen({ billing, onBack, onPay, onDenied }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleDeny() {
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      const result = await denyBilling(billing.id)
      onDenied(result.deniedAt)
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : '請求をことわれませんでした')
      setSubmitting(false)
    }
  }

  return (
    <main className="billing-detail">
      <ScreenHeader title="請求の詳細" onBack={onBack} />

      <div className="billing-detail-body">
        <time className="billing-detail-date" dateTime={billing.createdAt}>
          {formatDateTime(billing.createdAt)}
        </time>
        <BillingSummary billing={billing} />

        <div className="billing-detail-actions">
          <button type="button" className="primary-button" onClick={onPay}>
            支払う
          </button>
          <button
            type="button"
            className="secondary-button billing-detail-deny"
            aria-haspopup="dialog"
            onClick={() => {
              setError('')
              dialogRef.current?.showModal()
            }}
          >
            ことわる
          </button>
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="billing-denial"
        aria-labelledby="denial-question"
        onCancel={(event) => { if (submitting) event.preventDefault() }}
      >
        <button
          type="button"
          className="billing-denial-close"
          aria-label="閉じる"
          disabled={submitting}
          onClick={() => dialogRef.current?.close()}
        >
          ×
        </button>
        <BillingSummary billing={billing} />
        <p id="denial-question">本当にことわりますか？</p>
        {error && <p className="billing-denial-error" role="alert">{error}</p>}
        <SlideButton
          label={submitting ? '処理中…' : 'スライドしてことわる'}
          disabled={submitting}
          onComplete={handleDeny}
        />
      </dialog>
    </main>
  )
}
