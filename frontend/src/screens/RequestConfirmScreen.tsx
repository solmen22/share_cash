import { useRef, useState } from 'react'
import type { Account, Me, Recipient } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { RecipientCard } from '../components/RecipientCard'
import { AccountSummary } from '../components/AccountSummary'
import { SlideButton } from '../components/SlideButton'
import { ApiError } from '../api/client'
import { createBilling, type CreatedBilling } from '../api/billing'
import { yen } from '../format'
import type { RequestDraft } from './ReceiveScreen'
import './RequestConfirmScreen.css'

type Props = {
  me: Me
  account: Account
  recipient: Recipient
  draft: RequestDraft
  onBack: () => void
  onComplete: (billing: CreatedBilling) => void
}

export function RequestConfirmScreen({ me, account, recipient, draft, onBack, onComplete }: Props) {
  // 画面が描き直される前に2回目の操作が来ても二重に請求しないよう、ref でも送信中を持つ
  const sendingRef = useRef(false)
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState('')

  async function handleConfirm() {
    if (sendingRef.current) return
    sendingRef.current = true
    setSending(true)
    setSubmitError('')
    try {
      const billing = await createBilling({
        fromUserId: recipient.id,
        toBankAccountNumber: account.accountNumber,
        amount: draft.amount,
        message: draft.message,
      })
      onComplete(billing)
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : '請求できませんでした。もう一度お試しください')
      sendingRef.current = false
      setSending(false)
    }
  }

  return (
    <main className="request-confirm">
      <ScreenHeader title="請求内容の確認" onBack={onBack} />

      <div className="request-confirm-body">
        <AccountSummary me={me} account={account} />

        <section className="request-confirm-section" aria-label="請求先">
          <h2>請求先</h2>
          <RecipientCard recipient={recipient} />
        </section>

        <section className="request-confirm-section" aria-label="請求額">
          <h2>請求額</h2>
          <p className="request-confirm-amount">
            {yen.format(draft.amount)}<span>円</span>
          </p>
        </section>

        <section className="request-confirm-section" aria-label="メッセージ">
          <h2>メッセージ</h2>
          <p className="request-confirm-message">
            {draft.message || 'メッセージなし'}
          </p>
        </section>

        <div className="request-confirm-submit">
          {submitError && (
            <p className="request-confirm-error" role="alert">
              {submitError}
            </p>
          )}
          <SlideButton
            label={sending ? '請求中…' : 'スライドして請求する'}
            disabled={sending}
            onComplete={() => void handleConfirm()}
          />
        </div>
      </div>
    </main>
  )
}
