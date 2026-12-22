import { useState } from 'react'
import type { Recipient } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { AmountInput } from '../components/AmountInput'
import { RecipientCard } from '../components/RecipientCard'
import { SlideButton } from '../components/SlideButton'
import { sendMoney, TransferError } from '../api/transfer'
import './TransferScreen.css'

const MESSAGE_MAX_LENGTH = 50
const yen = new Intl.NumberFormat('ja-JP')

export type TransferResult = {
  amount: number
  message: string
  newBalance: number
  completedAt: string
}

type Props = {
  balance: number
  recipient: Recipient
  onBack: () => void
  onComplete: (result: TransferResult) => void
}

export function TransferScreen({ balance, recipient, onBack, onComplete }: Props) {
  const [amountDigits, setAmountDigits] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const amount = amountDigits === '' ? 0 : Number(amountDigits)
  const overBalance = amount > balance
  const canSend = amount > 0 && !overBalance && !sending

  async function handleSend() {
    if (!canSend) return

    setSending(true)
    setSubmitError('')
    try {
      const { newBalance, completedAt } = await sendMoney({ recipientId: recipient.id, amount, message, balance })
      onComplete({ amount, message, newBalance, completedAt })
    } catch (error) {
      setSubmitError(
        error instanceof TransferError ? error.message : '送金できませんでした。もう一度お試しください',
      )
      setSending(false)
    }
  }

  return (
    <main className="transfer">
      <ScreenHeader title="送金" onBack={onBack} />

      {/* form にすると Enter キーでスライドせずに送金されうるため、div にしている */}
      <div className="transfer-form">
        <RecipientCard recipient={recipient} onClick={onBack} />

        <p className="transfer-balance">
          残高 <span>{yen.format(balance)}円</span>
        </p>

        <div className="transfer-field">
          <label htmlFor="transfer-amount">送金額</label>
          <div className={`transfer-amount ${overBalance ? 'is-error' : ''}`}>
            <AmountInput
              id="transfer-amount"
              digits={amountDigits}
              onChange={(digits) => {
                setAmountDigits(digits)
                setSubmitError('')
              }}
              aria-invalid={overBalance}
              aria-describedby="transfer-amount-error"
            />
            <span>円</span>
          </div>
          <p id="transfer-amount-error" className="transfer-error" role="alert">
            {overBalance ? '残高を超える金額は送金できません' : ''}
          </p>
        </div>

        <div className="transfer-field">
          <label htmlFor="transfer-message">メッセージ（任意）</label>
          <textarea
            id="transfer-message"
            rows={3}
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder="ランチ代です！"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <p className="transfer-counter">
            {message.length} / {MESSAGE_MAX_LENGTH}
          </p>
        </div>

        {submitError && (
          <p className="transfer-error" role="alert">
            {submitError}
          </p>
        )}

        <div className="transfer-submit">
          <SlideButton
            label={sending ? '送金中…' : 'スライドして送金する'}
            disabled={!canSend}
            onComplete={handleSend}
          />
        </div>
      </div>
    </main>
  )
}
