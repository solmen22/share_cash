import { useEffect, useState } from 'react'
import type { BillingStatus, HistoryItem, HistoryType } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { ApiError } from '../api/client'
import { fetchHistory } from '../api/history'
import { CopyLinkButton } from '../components/CopyLinkButton'
import { paymentLinkUrl } from '../paymentLinkUrl'
import { formatAccount, formatDateTime, yen } from '../format'
import './HistoryScreen.css'

type Props = {
  myName: string
  // 自分の口座が2つ以上あるか。ある場合は、各履歴でどの自分の口座を使ったかを表示する
  hasMultipleAccounts: boolean
  onBack: () => void
  onResend: (item: HistoryItem) => void
}

const TYPE_OPTIONS: { value: HistoryType; label: string }[] = [
  { value: 'all', label: 'すべて' },
  { value: 'sent', label: '送金' },
  { value: 'received', label: '受け取り' },
  { value: 'billing', label: '請求' },
]

const STATUS_OPTIONS: { value: BillingStatus; label: string }[] = [
  { value: 'all', label: 'すべて' },
  { value: 'completed', label: '完了' },
  { value: 'pending', label: '未完了' },
  { value: 'denied', label: '取消' },
]

type Result = { key: string; items?: HistoryItem[]; error?: string }

export function HistoryScreen({ myName, hasMultipleAccounts, onBack, onResend }: Props) {
  const [type, setType] = useState<HistoryType>('all')
  const [status, setStatus] = useState<BillingStatus>('all')
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<Result | null>(null)

  // 請求の状態は「すべて」と「請求」のときだけ選べる
  const showStatus = type === 'all' || type === 'billing'
  const key = `${type}:${status}:${reloadCount}`

  useEffect(() => {
    // 条件を切り替えた後に、古い条件の通信の結果で上書きしないようにする
    let ignore = false
    fetchHistory(type, status)
      .then((items) => {
        if (!ignore) setResult({ key, items })
      })
      .catch((error: unknown) => {
        if (!ignore) {
          setResult({ key, error: error instanceof ApiError ? error.message : '履歴を読み込めませんでした' })
        }
      })
    return () => {
      ignore = true
    }
  }, [key, type, status])

  // 今の条件の結果がまだ届いていなければ読み込み中とする
  const loading = result?.key !== key

  return (
    <main className="history">
      <ScreenHeader title="取引履歴" onBack={onBack} />

      <section className="history-filters">
        <FilterGroup
          label="取引の種類"
          options={TYPE_OPTIONS}
          value={type}
          onChange={(next) => {
            setType(next)
            // 送金・受け取りでは請求の状態を使わないため、選び直したときに「すべて」へ戻す
            if (next === 'sent' || next === 'received') setStatus('all')
          }}
        />
        {showStatus && <FilterGroup label="請求の状態" options={STATUS_OPTIONS} value={status} onChange={setStatus} />}
      </section>

      <section className="history-list" aria-busy={loading}>
        {loading ? (
          <p className="history-note">読み込み中…</p>
        ) : result?.error ? (
          <div className="history-note">
            <p role="alert">{result.error}</p>
            <button type="button" className="secondary-button" onClick={() => setReloadCount((n) => n + 1)}>
              もう一度読み込む
            </button>
          </div>
        ) : result?.items?.length ? (
          <ul>
            {result.items.map((item) => (
              <HistoryRow
                key={`${item.type}:${item.direction}:${item.id}`}
                item={item}
                myName={myName}
                hasMultipleAccounts={hasMultipleAccounts}
                onResend={onResend}
              />
            ))}
          </ul>
        ) : (
          <p className="history-note">該当する履歴はありません</p>
        )}
      </section>
    </main>
  )
}

type FilterGroupProps<T extends string> = {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

function FilterGroup<T extends string>({ label, options, value, onChange }: FilterGroupProps<T>) {
  return (
    <div className="history-filter" role="group" aria-label={label}>
      <p className="history-filter-label">{label}</p>
      <div className="history-filter-options">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="history-filter-option"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

type Detail = { label: string; value: string }

// 履歴1件の見出し・金額・詳細の行を、種類ごとに組み立てる
function describe(item: HistoryItem, myName: string, hasMultipleAccounts: boolean) {
  // 未払いのリンクでの請求は、相手が決まっていない
  const name = item.counterpart ? `${item.counterpart.name}さん` : ''
  const account = (a: HistoryItem['counterpartAccount']) => (a ? formatAccount(a) : null)
  const details: (Detail | null)[] = []
  let title: string
  let amount: string
  let amountKind: 'out' | 'in' | 'billing'

  if (item.type === 'transfer') {
    if (item.direction === 'out') {
      title = `${name}へ送金`
      amount = `-${yen.format(item.amount)}円`
      amountKind = 'out'
      details.push({ label: '送金先', value: account(item.counterpartAccount) ?? '' })
      if (hasMultipleAccounts) details.push({ label: '送金元', value: account(item.myAccount) ?? '' })
    } else {
      title = `${name}から受け取り`
      amount = `+${yen.format(item.amount)}円`
      amountKind = 'in'
      details.push({ label: '送金元', value: account(item.counterpartAccount) ?? '' })
      if (hasMultipleAccounts) details.push({ label: '入金先', value: account(item.myAccount) ?? '' })
    }
  } else {
    amount = `${yen.format(item.amount)}円`
    amountKind = 'billing'
    if (item.deniedAt) {
      title = item.direction === 'out' ? `${name}に請求` : `${name}から請求`
      // 拒否時には支払口座は決まっていないため、支払う予定だった人を表示する
      const payer = item.direction === 'out' ? name : `${myName}さん`
      details.push({ label: '支払元', value: `${payer}（支払いなし）` })
    } else if (item.direction === 'out') {
      // 自分が請求した：相手が支払いに使った口座を表示する
      title = item.counterpart ? `${name}に請求` : 'リンクで請求'
      if (item.isCompleted) details.push({ label: '支払元', value: account(item.counterpartAccount) ?? '' })
      if (hasMultipleAccounts) details.push({ label: '受取口座', value: account(item.myAccount) ?? '' })
    } else {
      // 自分が請求された：支払先（請求した人の口座）を表示する
      title = `${name}から請求`
      details.push({ label: '支払先', value: account(item.counterpartAccount) ?? '' })
      if (item.isCompleted && hasMultipleAccounts) {
        details.push({ label: '支払元', value: account(item.myAccount) ?? '' })
      }
    }
    details.push({ label: '請求日時', value: formatDateTime(item.occurredAt) })
    if (item.deniedAt) details.push({ label: '取消日時', value: formatDateTime(item.deniedAt) })
    if (item.isCompleted && item.completedAt) {
      details.push({ label: '支払日時', value: formatDateTime(item.completedAt) })
    }
  }
  return { title, amount, amountKind, details: details.filter((d): d is Detail => d !== null) }
}

type HistoryRowProps = Pick<Props, 'myName' | 'hasMultipleAccounts' | 'onResend'> & { item: HistoryItem }

function HistoryRow({ item, myName, hasMultipleAccounts, onResend }: HistoryRowProps) {
  const { title, amount, amountKind, details } = describe(item, myName, hasMultipleAccounts)
  const status = item.deniedAt ? 'denied' : item.isCompleted ? 'completed' : 'pending'

  return (
    <li className="history-item">
      {item.counterpart ? (
        <img className="history-item-icon" src={item.counterpart.iconUrl} alt="" />
      ) : (
        <span className="history-item-icon is-link" aria-hidden="true">
          🔗
        </span>
      )}
      <div className="history-item-body">
        <div className="history-item-head">
          <p className="history-item-title">{title}</p>
          <p className={`history-item-amount is-${amountKind}`}>{amount}</p>
        </div>

        <div className="history-item-tags">
          {item.type === 'billing' && (
            <span className={`history-tag is-${status}`}>
              {STATUS_OPTIONS.find((option) => option.value === status)?.label}
            </span>
          )}
          {item.type === 'transfer' && item.billingId && <span className="history-tag">請求への支払い</span>}
          {item.type === 'transfer' && <time className="history-item-date">{formatDateTime(item.occurredAt)}</time>}
        </div>

        <dl className="history-item-details">
          {details.map((d) => (
            <div key={d.label}>
              <dt>{d.label}</dt>
              <dd>{d.value}</dd>
            </div>
          ))}
        </dl>

        {item.message && <p className="history-item-message">{item.message}</p>}
        {item.linkId && !item.isCompleted && (
          <div className="history-link-actions">
            <a href={`#link/${item.linkId}`}>詳細・取り消し</a>
            <CopyLinkButton url={paymentLinkUrl(item.linkId)} className="secondary-button history-resend" />
          </div>
        )}
        {item.type === 'transfer' && item.direction === 'out' && item.counterpartAccount && (
          <button type="button" className="secondary-button history-resend" onClick={() => onResend(item)}>
            <span aria-hidden="true">↻</span> 再度送る
          </button>
        )}
      </div>
    </li>
  )
}
