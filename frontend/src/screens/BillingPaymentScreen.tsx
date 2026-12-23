import { useState } from 'react'
import type { Billing, Me } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { SlideButton } from '../components/SlideButton'
import { ApiError } from '../api/client'
import type { SendMoneyResult } from '../api/transfer'
import { formatAccount, yen } from '../format'
// 入力欄とエラーの見た目（transfer-field など）は送金画面と共通
import './TransferScreen.css'
import './BillingPaymentScreen.css'

const MESSAGE_MAX_LENGTH = 50

type Props = {
  me: Me
  // 支払い元の口座の初期値。ホーム画面で表示していた口座
  initialFromAccountNumber: string
  billing: Pick<Billing, 'requester' | 'amount'>
  // 支払いを API に依頼する
  onPay: (fromBankAccountNumber: string, message: string) => Promise<SendMoneyResult>
  onBack: () => void
  onComplete: (result: SendMoneyResult) => void
}

export function BillingPaymentScreen({ me, initialFromAccountNumber, billing, onPay, onBack, onComplete }: Props) {
  const { requester, amount } = billing
  const [fromAccountNumber, setFromAccountNumber] = useState(initialFromAccountNumber)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const fromAccount = me.accounts.find((a) => a.accountNumber === fromAccountNumber)
  const balance = fromAccount?.balance ?? 0
  const overBalance = amount > balance
  const canPay = !!fromAccount && !overBalance && !sending

  async function handlePay() {
    if (!canPay) return

    setSending(true)
    setSubmitError('')
    try {
      onComplete(await onPay(fromAccountNumber, message))
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : '支払えませんでした。もう一度お試しください')
      setSending(false)
    }
  }

  return (
    <main className="billing-payment">
      <ScreenHeader title="支払い" onBack={onBack} />

      <div className="billing-payment-body">
        <section className="billing-payment-account" aria-label="支払い元の口座">
          <img src={me.iconUrl} alt="" />
          <div>
            <p className="billing-payment-name">
              {me.name}
              <small>さん</small>
            </p>
            {fromAccount && <p className="billing-payment-number">{formatAccount(fromAccount)}</p>}
            <p className="billing-payment-balance">
              残高 <span>{yen.format(balance)}円</span>
            </p>
          </div>
        </section>

        {me.accounts.length > 1 && (
          <div className="transfer-field">
            <label htmlFor="billing-payment-from">支払い元の口座</label>
            <select
              id="billing-payment-from"
              value={fromAccountNumber}
              disabled={sending}
              onChange={(e) => {
                setFromAccountNumber(e.target.value)
                setSubmitError('')
              }}
            >
              {me.accounts.map((a) => (
                <option key={a.accountNumber} value={a.accountNumber}>
                  {formatAccount(a)}（残高 {yen.format(a.balance)}円）
                </option>
              ))}
            </select>
          </div>
        )}

        <section className="billing-payment-recipient" aria-label="支払い先">
          <img src={requester.iconUrl} alt="" />
          <p className="billing-payment-name">
            {requester.name}
            <small>さんへ</small>
          </p>
        </section>

        <section>
          <h2>送金額</h2>
          <p className="billing-payment-amount">
            {yen.format(amount)}
            <span>円</span>
          </p>
        </section>

        <div className="transfer-field">
          <label htmlFor="billing-payment-message">メッセージ（任意）</label>
          <textarea
            id="billing-payment-message"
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

        <div className="billing-payment-pay">
          <p className="transfer-error" role="alert">
            {overBalance ? '残高が足りないため支払えません' : submitError}
          </p>
          <SlideButton
            label={sending ? '支払い中…' : 'スライドして支払う'}
            disabled={!canPay}
            onComplete={handlePay}
          />
        </div>
      </div>
    </main>
  )
}
