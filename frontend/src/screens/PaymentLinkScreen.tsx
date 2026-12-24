import { useEffect, useState } from 'react'
import type { PaymentLink } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { CopyLinkButton } from '../components/CopyLinkButton'
import { ApiError } from '../api/client'
import { cancelPaymentLink, fetchPaymentLink } from '../api/paymentLink'
import { paymentLinkUrl } from '../paymentLinkUrl'
import { formatDateTime, yen } from '../format'
import approval from '../assets/icons/approval.png'
// 相手に見せる内容は、請求の詳細画面と同じ見た目にする
import './BillingDetailScreen.css'
import './PaymentLinkScreen.css'

type Props = {
  linkId: string
  // 発行した直後か。見出しの文言を変える
  justCreated: boolean
  onHome: () => void
  onPay: (link: PaymentLink) => void
}

type Result = { link?: PaymentLink; error?: string }

export function PaymentLinkScreen({ linkId, justCreated, onHome, onPay }: Props) {
  const [result, setResult] = useState<Result | null>(null)
  const [cancelled, setCancelled] = useState(false)

  useEffect(() => {
    let ignore = false
    fetchPaymentLink(linkId)
      .then((link) => {
        if (!ignore) setResult({ link })
      })
      .catch((error: unknown) => {
        if (!ignore) setResult({ error: error instanceof ApiError ? error.message : 'リンクを読み込めませんでした' })
      })
    return () => {
      ignore = true
    }
  }, [linkId])

  const link = result?.link

  if (!link || cancelled || (link.isPaid && !link.isOwn)) {
    const message = cancelled
      ? 'リンクの発行を取り消しました'
      : link
        ? 'このリンクは支払済みです'
        : (result?.error ?? '読み込み中…')
    return (
      <main className="link-status">
        <p role="status">{message}</p>
        {result && (
          <button type="button" className="secondary-button" onClick={onHome}>
            ホームに戻る
          </button>
        )}
      </main>
    )
  }

  if (link.isOwn) {
    return <IssuedLink link={link} justCreated={justCreated} onHome={onHome} onCancelled={() => setCancelled(true)} />
  }

  const { requester, amount, message, createdAt } = link
  return (
    <main className="billing-detail">
      <ScreenHeader title="請求の詳細" />

      <div className="billing-detail-body">
        <time className="billing-detail-date" dateTime={createdAt}>
          {formatDateTime(createdAt)}
        </time>

        <div className="billing-detail-requester">
          <img src={requester.iconUrl} alt="" />
          <p>
            {requester.name}
            <small>さんから</small>
          </p>
        </div>

        <section>
          <h2>請求額</h2>
          <p className="billing-detail-amount">
            {yen.format(amount)}
            <span>円</span>
          </p>
        </section>

        <section>
          <h2>メッセージ</h2>
          <p className="billing-detail-message">{message ?? 'メッセージはありません'}</p>
        </section>

        <div className="link-actions">
          <button type="button" className="primary-button" onClick={() => onPay(link)}>
            支払いに進む
          </button>
          {/* ホームに戻るだけで、リンクは失効しない */}
          <button type="button" className="secondary-button" onClick={onHome}>
            支払いをやめる
          </button>
        </div>
      </div>
    </main>
  )
}

type IssuedLinkProps = {
  link: PaymentLink
  justCreated: boolean
  onHome: () => void
  onCancelled: () => void
}

// 発行した本人が見る画面。リンクのコピーと発行の取り消しができる
function IssuedLink({ link, justCreated, onHome, onCancelled }: IssuedLinkProps) {
  // 押し間違いで取り消さないよう、もう一度確認する
  const [confirming, setConfirming] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [error, setError] = useState('')
  const url = paymentLinkUrl(link.id)

  async function handleCancel() {
    setCancelling(true)
    setError('')
    try {
      await cancelPaymentLink(link.id)
      onCancelled()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '取り消せませんでした')
      setCancelling(false)
    }
  }

  return (
    <main className="link-issued">
      <img className="link-issued-icon" src={approval} alt="" />
      <h1>{link.isPaid ? 'このリンクは支払済みです' : justCreated ? 'リンクを発行しました' : '発行したリンク'}</h1>
      <time dateTime={link.createdAt}>{formatDateTime(link.createdAt)}</time>

      <section className="link-issued-detail">
        <p className="link-issued-amount">
          {yen.format(link.amount)}
          <span>円</span>
        </p>
        {link.message && <p className="link-issued-message">{link.message}</p>}
      </section>

      {!link.isPaid && (
        <section className="link-issued-url">
          <input aria-label="発行されたリンク" readOnly value={url} onFocus={(e) => e.target.select()} />
          <CopyLinkButton url={url} />
          <p>有効期限：{formatDateTime(link.expiresAt)}</p>
        </section>
      )}

      <div className="link-issued-bottom">
        <button type="button" className="secondary-button" onClick={onHome}>
          ホームに戻る
        </button>
        {!link.isPaid &&
          (confirming ? (
            <p className="link-issued-confirm">
              取り消すとこのリンクは使えなくなります
              <button type="button" className="link-text-button is-danger" disabled={cancelling} onClick={handleCancel}>
                取り消す
              </button>
              <button type="button" className="link-text-button" disabled={cancelling} onClick={() => setConfirming(false)}>
                やめる
              </button>
            </p>
          ) : (
            <button type="button" className="link-text-button" onClick={() => setConfirming(true)}>
              リンクの発行を取り消す
            </button>
          ))}
        {error && (
          <p className="link-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  )
}
