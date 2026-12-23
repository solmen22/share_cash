import { useLayoutEffect, useRef } from 'react'
import type { Billing } from '../types'
import { formatDateTime, yen } from '../format'
import chevronRight from '../assets/icons/chevron-right.png'
import './BillingReminder.css'

type Props = {
  billings: Billing[]
  onAcknowledge: () => void
  onPay: (billing: Billing) => void
}

export function BillingReminder({ billings, onAcknowledge, onPay }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="billing-reminder"
      aria-labelledby="reminder-title"
      onCancel={(event) => event.preventDefault()}
    >
      <h2 id="reminder-title" tabIndex={-1} autoFocus>
        1週間以上経過した未払い請求
        <span>{billings.length}件</span>
      </h2>
      <ul>
        {billings.map((billing) => (
          <li key={billing.id}>
            <button type="button" className="reminder-item" onClick={() => onPay(billing)}>
              <img className="reminder-avatar" src={billing.requester.iconUrl} alt="" />
              <span className="reminder-requester">
                {billing.requester.name}<small>さん</small>
                <time dateTime={billing.createdAt}>{formatDateTime(billing.createdAt)}</time>
              </span>
              <span className="reminder-amount">
                {yen.format(billing.amount)}円
                <small>{billing.elapsedDays}日経過</small>
              </span>
              <img className="reminder-chevron" src={chevronRight} alt="" />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="primary-button" onClick={onAcknowledge}>
        確認しました
      </button>
    </dialog>
  )
}
