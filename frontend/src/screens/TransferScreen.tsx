import { useState, type FormEvent } from 'react'
import type { Recipient } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { RecipientCard } from '../components/RecipientCard'
import { sendMoney, TransferError } from '../api/transfer'
import './TransferScreen.css'

const MESSAGE_MAX_LENGTH = 50
const AMOUNT_MAX_DIGITS = 9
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

// 全角数字を半角にし、数字以外と先頭の0を取り除く
function toDigits(value: string): string {
  return value
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[^0-9]/g, '')
    .replace(/^0+/, '')
    .slice(0, AMOUNT_MAX_DIGITS)
}

export function TransferScreen({ balance, recipient, onBack, onComplete }: Props) {
  const [amountDigits, setAmountDigits] = useState('')
  // 日本語入力の変換中は入力欄の文字をそのまま表示し、確定してから数字に変換する。
  // 変換中に書き換えると、変換中の文字が二重に入力される
  const [composingText, setComposingText] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const amount = amountDigits === '' ? 0 : Number(amountDigits)
  const overBalance = amount > balance
  const canSend = amount > 0 && !overBalance && !sending

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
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

      <form className="transfer-form" onSubmit={handleSubmit}>
        <RecipientCard recipient={recipient} onClick={onBack} />

        <p className="transfer-balance">
          残高 <span>{yen.format(balance)}円</span>
        </p>

        <div className="transfer-field">
          <label htmlFor="transfer-amount">送金額</label>
          <div className={`transfer-amount ${overBalance ? 'is-error' : ''}`}>
            <input
              id="transfer-amount"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={composingText ?? (amountDigits === '' ? '' : yen.format(amount))}
              onCompositionStart={(e) => setComposingText(e.currentTarget.value)}
              onCompositionEnd={(e) => {
                setComposingText(null)
                setAmountDigits(toDigits(e.currentTarget.value))
              }}
              onChange={(e) => {
                if (e.nativeEvent instanceof InputEvent && e.nativeEvent.isComposing) {
                  setComposingText(e.target.value)
                  return
                }
                setComposingText(null)
                setAmountDigits(toDigits(e.target.value))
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

        <button type="submit" className="primary-button transfer-submit" disabled={!canSend}>
          {sending ? '送金中…' : '送金する'}
        </button>
      </form>
    </main>
  )
}
