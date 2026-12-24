import { useRef, useState, type FormEvent } from 'react'
import type { Account, Me } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { AmountInput } from '../components/AmountInput'
import { AccountSummary } from '../components/AccountSummary'
import { formatAccount } from '../format'
import { ApiError } from '../api/client'
import { createPaymentLink } from '../api/paymentLink'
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
  onLinkCreated: (linkId: string) => void
}

export function ReceiveScreen({
  me,
  account,
  onSelectAccount,
  initialDraft,
  onBack,
  onSelectPerson,
  onLinkCreated,
}: Props) {
  const [amountDigits, setAmountDigits] = useState(
    initialDraft && initialDraft.amount > 0 ? String(initialDraft.amount) : '',
  )
  const [message, setMessage] = useState(initialDraft?.message ?? '')

  const amount = amountDigits === '' ? 0 : Number(amountDigits)
  const canSelectPerson = amount > 0

  // 二重に発行しないよう、ref でも発行中を持つ
  const issuingRef = useRef(false)
  const [issuing, setIssuing] = useState(false)
  const [linkError, setLinkError] = useState('')

  async function handleIssueLink() {
    if (!canSelectPerson || issuingRef.current) return
    issuingRef.current = true
    setIssuing(true)
    setLinkError('')
    try {
      const link = await createPaymentLink({ toBankAccountNumber: account.accountNumber, amount, message })
      onLinkCreated(link.id)
    } catch (error) {
      setLinkError(error instanceof ApiError ? error.message : 'リンクを発行できませんでした')
      issuingRef.current = false
      setIssuing(false)
    }
  }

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
          <button
            type="button"
            className="secondary-button"
            disabled={!canSelectPerson || issuing}
            onClick={() => void handleIssueLink()}
          >
            {issuing ? '発行中…' : 'リンクを発行'}
          </button>
          {linkError && (
            <p className="receive-error" role="alert">
              {linkError}
            </p>
          )}
        </div>
      </form>
    </main>
  )
}
