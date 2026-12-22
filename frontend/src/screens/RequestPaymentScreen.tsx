import { useState } from 'react'
import type { PaymentRequest, User } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { SlideButton } from '../components/SlideButton'
import { sendMoney, TransferError } from '../api/transfer'
import type { TransferResult } from './TransferScreen'
// メッセージ欄とエラーの見た目（transfer-field など）は送金画面と共通
import './TransferScreen.css'
import './RequestPaymentScreen.css'

// DB の message の上限と同じ
const MESSAGE_MAX_LENGTH = 50
const yen = new Intl.NumberFormat('ja-JP')

type Props = {
  user: User
  request: PaymentRequest
  onBack: () => void
  onComplete: (result: TransferResult) => void
}

export function RequestPaymentScreen({ user, request, onBack, onComplete }: Props) {
  const { requester, amount } = request
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const overBalance = amount > user.balance
  const error = overBalance ? '残高が足りないため支払えません' : submitError

  async function handlePay() {
    if (sending || overBalance) return

    setSending(true)
    setSubmitError('')
    try {
      const { newBalance, completedAt } = await sendMoney({
        recipientId: requester.id,
        amount,
        message,
        balance: user.balance,
      })
      onComplete({ amount, message, newBalance, completedAt })
    } catch (error) {
      setSubmitError(
        error instanceof TransferError ? error.message : '支払えませんでした。もう一度お試しください',
      )
      setSending(false)
    }
  }

  return (
    <main className="request-payment">
      <ScreenHeader title="支払い" onBack={onBack} />

      <div className="request-payment-body">
        <section className="request-payment-account" aria-label="支払い元の口座">
          <img src={user.iconUrl} alt="" />
          <div>
            <p className="request-payment-name">
              {user.name}
              <small>さん</small>
            </p>
            <p className="request-payment-number">
              {user.branchName}
              {user.branchCode} {user.accountNumber}
            </p>
            <p className="request-payment-balance">
              残高 <span>{yen.format(user.balance)}円</span>
            </p>
          </div>
        </section>

        <section className="request-payment-recipient" aria-label="支払い先">
          <img src={requester.iconUrl} alt="" />
          <p className="request-payment-name">
            {requester.name}
            <small>さんへ</small>
          </p>
        </section>

        <section>
          <h2>送金額</h2>
          <p className="request-payment-amount">
            {yen.format(amount)}
            <span>円</span>
          </p>
        </section>

        <div className="transfer-field">
          <label htmlFor="request-payment-message">メッセージ（任意）</label>
          <textarea
            id="request-payment-message"
            rows={3}
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder="ありがとう！"
            value={message}
            disabled={sending}
            onChange={(e) => setMessage(e.target.value)}
          />
          <p className="transfer-counter">
            {message.length} / {MESSAGE_MAX_LENGTH}
          </p>
        </div>

        <div className="request-payment-pay">
          <p className="transfer-error" role="alert">
            {error}
          </p>
          <SlideButton
            label={sending ? '支払い中…' : 'スライドして支払う'}
            disabled={sending || overBalance}
            onComplete={handlePay}
          />
        </div>
      </div>
    </main>
  )
}
