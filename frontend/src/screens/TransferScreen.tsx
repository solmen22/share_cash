import { useRef, useState } from 'react'
import type { Account, Recipient } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { RecipientCard } from '../components/RecipientCard'
import { SlideButton } from '../components/SlideButton'
import { AmountInput } from '../components/AmountInput'
import { ApiError } from '../api/client'
import { sendMoney, type SendMoneyResult } from '../api/transfer'
import { formatAccount, yen } from '../format'
import './TransferScreen.css'

const MESSAGE_MAX_LENGTH = 50

type Props = {
  // 自分の口座の一覧
  accounts: Account[]
  // 送金元の口座の初期値。ホーム画面で表示していた口座
  initialFromAccountNumber: string
  recipient: Recipient
  resend?: { toAccountNumber: string; amount: number }
  onBack: () => void
  onComplete: (result: SendMoneyResult) => void
}

export function TransferScreen({ accounts, initialFromAccountNumber, recipient, resend, onBack, onComplete }: Props) {
  const [fromAccountNumber, setFromAccountNumber] = useState(initialFromAccountNumber)
  // 履歴からは前回の口座に固定する。通常送金で候補が複数ある場合は選ぶまで空にする
  const [toAccountNumber, setToAccountNumber] = useState(
    resend?.toAccountNumber ?? (recipient.accounts.length === 1 ? recipient.accounts[0].accountNumber : ''),
  )
  const [amountDigits, setAmountDigits] = useState(resend ? String(resend.amount) : '')
  const [message, setMessage] = useState('')
  // 画面が描き直される前に2回目の操作が来ても二重に送金しないよう、ref でも送信中を持つ
  const sendingRef = useRef(false)
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const fromAccount = accounts.find((a) => a.accountNumber === fromAccountNumber)
  const balance = fromAccount?.balance ?? 0
  const amount = amountDigits === '' ? 0 : Number(amountDigits)
  const overBalance = amount > balance
  const canSend = !!fromAccount && toAccountNumber !== '' && amount > 0 && !overBalance && !sending

  async function handleSend() {
    if (!canSend || sendingRef.current) return
    sendingRef.current = true

    setSending(true)
    setSubmitError('')
    try {
      const result = await sendMoney({
        fromBankAccountNumber: fromAccountNumber,
        toBankAccountNumber: toAccountNumber,
        amount,
        message,
      })
      onComplete(result)
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : '送金できませんでした。もう一度お試しください')
      sendingRef.current = false
      setSending(false)
    }
  }

  return (
    <main className="transfer">
      <ScreenHeader title="送金" onBack={onBack} />

      {/* Enter キーでは送金せず、スライドしたときだけ送金する */}
      <form className="transfer-form" onSubmit={(e) => e.preventDefault()}>
        <RecipientCard recipient={recipient} onClick={resend ? undefined : onBack} />

        {recipient.accounts.length > 1 && (
          <div className="transfer-field">
            <label htmlFor="transfer-to-account">送金先の口座</label>
            <select
              id="transfer-to-account"
              disabled={!!resend}
              value={toAccountNumber}
              onChange={(e) => {
                setToAccountNumber(e.target.value)
                setSubmitError('')
              }}
            >
              <option value="" disabled>
                選択してください
              </option>
              {recipient.accounts.map((a) => (
                <option key={a.accountNumber} value={a.accountNumber}>
                  {formatAccount(a)}
                </option>
              ))}
            </select>
          </div>
        )}

        {accounts.length > 1 && (
          <div className="transfer-field">
            <label htmlFor="transfer-from-account">送金元の口座</label>
            <select
              id="transfer-from-account"
              value={fromAccountNumber}
              onChange={(e) => {
                setFromAccountNumber(e.target.value)
                setSubmitError('')
              }}
            >
              {accounts.map((a) => (
                <option key={a.accountNumber} value={a.accountNumber}>
                  {formatAccount(a)}（残高 {yen.format(a.balance)}円）
                </option>
              ))}
            </select>
          </div>
        )}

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
            onComplete={() => void handleSend()}
          />
        </div>
      </form>
    </main>
  )
}
