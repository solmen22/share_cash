import { useState, type FormEvent } from 'react'
import type { Account, Me } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { AmountInput } from '../components/AmountInput'
import { AccountSummary } from '../components/AccountSummary'
import { formatAccount } from '../format'
import './ReceiveScreen.css'

const MESSAGE_MAX_LENGTH = 50

export type RequestDraft = {
  amount: number
  message: string
}

type Props = {
  me: Me
  // 受け取る口座
  account: Account
  onSelectAccount: (accountNumber: string) => void
  initialDraft: RequestDraft | null
  onBack: () => void
  onSelectPerson: (draft: RequestDraft) => void
}

export function ReceiveScreen({
  me,
  account,
  onSelectAccount,
  initialDraft,
  onBack,
  onSelectPerson,
}: Props) {
  const [amountDigits, setAmountDigits] = useState(
    initialDraft && initialDraft.amount > 0 ? String(initialDraft.amount) : '',
  )
  const [message, setMessage] = useState(initialDraft?.message ?? '')

  const amount = amountDigits === '' ? 0 : Number(amountDigits)
  const canSelectPerson = amount > 0

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (canSelectPerson) {
      onSelectPerson({ amount, message })
    }
  }

  return (
    <main className="receive">
      <ScreenHeader title="もらう" onBack={onBack} />

      <form className="receive-form" onSubmit={handleSubmit}>
        <AccountSummary me={me} account={account} />

        {me.accounts.length > 1 && (
          <div className="receive-field">
            <label htmlFor="request-account">受け取る口座</label>
            <select
              id="request-account"
              value={account.accountNumber}
              onChange={(e) => onSelectAccount(e.target.value)}
            >
              {me.accounts.map((a) => (
                <option key={a.accountNumber} value={a.accountNumber}>
                  {formatAccount(a)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="receive-field">
          <label htmlFor="request-amount">請求額</label>
          <div className="receive-amount">
            <AmountInput
              id="request-amount"
              digits={amountDigits}
              onChange={setAmountDigits}
            />
            <span>円</span>
          </div>
        </div>

        <div className="receive-field">
          <label htmlFor="request-message">メッセージ（任意）</label>
          <textarea
            id="request-message"
            rows={3}
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder="忘年会代です！"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <p className="receive-counter">
            {message.length} / {MESSAGE_MAX_LENGTH}
          </p>
        </div>

        <div className="receive-actions">
          <button
            type="submit"
            className="primary-button"
            disabled={!canSelectPerson}
          >
            人を選ぶ
          </button>
          <button type="button" className="secondary-button" disabled>
            リンクを発行
          </button>
        </div>
      </form>
    </main>
  )
}
