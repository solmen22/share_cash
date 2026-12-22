import type { Recipient, User } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { RecipientCard } from '../components/RecipientCard'
import { SlideButton } from '../components/SlideButton'
import type { RequestDraft } from './ReceiveScreen'
import './RequestConfirmScreen.css'

const yen = new Intl.NumberFormat('ja-JP')

// DBのtransaction_historyへ保存する請求内容。請求した時点では未完了なのでisCompleteはfalse
// お金は請求先から自分へ動くため、fromは請求先の口座、toは自分の口座

export type RequestPayload = {
  fromBankAccountNumber: string
  toBankAccountNumber: string
  amount: number
  message: string | null
  isComplete: false
}

type Props = {
  user: User
  recipient: Recipient
  draft: RequestDraft
  onBack: () => void
  onConfirm: (payload: RequestPayload) => void
}

export function RequestConfirmScreen({
  user,
  recipient,
  draft,
  onBack,
  onConfirm,
}: Props) {
  function handleConfirm() {
    onConfirm({
      fromBankAccountNumber: recipient.accountNumber,
      toBankAccountNumber: user.accountNumber,
      amount: draft.amount,
      message: draft.message === '' ? null : draft.message,
      isComplete: false,
    })
  }

  return (
    <main className="request-confirm">
      <ScreenHeader title="請求内容の確認" onBack={onBack} />

      <div className="request-confirm-body">
        <section className="request-confirm-account" aria-label="自分の口座情報">
          <img className="request-confirm-account-icon" src={user.iconUrl} alt="" />
          <div className="request-confirm-account-detail">
            <p className="request-confirm-account-name">{user.name}さん</p>
            <p className="request-confirm-account-number">
              {user.branchName}{user.branchCode} {user.accountNumber}
            </p>
          </div>
          <p className="request-confirm-balance">
            残高 <span>{yen.format(user.balance)}円</span>
          </p>
        </section>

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
          <SlideButton label="スライドして請求する" onComplete={handleConfirm} />
        </div>
      </div>
    </main>
  )
}
