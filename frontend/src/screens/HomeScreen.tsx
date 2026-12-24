import type { Account, Billing, Me } from '../types'
import { formatAccount, yen } from '../format'
import { BillingReminder } from '../components/BillingReminder'
import { BrandHeader } from '../components/ScreenHeader'
import wallet from '../assets/icons/wallet.png'
import './HomeScreen.css'

type Props = {
  me: Me
  // 表示する口座。口座を1つも持たない場合は null
  account: Account | null
  // 自分宛ての未払いの請求
  billings: Billing[]
  reminders: Billing[]
  onAcknowledge: () => void
  onPayBilling: (billing: Billing) => void
  onSelectAccount: (accountNumber: string) => void
  onSend: () => void
  onReceive: () => void
  onHistory: () => void
  onLogout: () => void
  onSelectBilling: (billing: Billing) => void
}

export function HomeScreen({
  me,
  account,
  billings,
  reminders,
  onAcknowledge,
  onPayBilling,
  onSelectAccount,
  onSend,
  onReceive,
  onHistory,
  onSelectBilling,
  onLogout,
}: Props) {
  return (
    <main className="home">
      {reminders.length > 0 && (
        <BillingReminder billings={reminders} onAcknowledge={onAcknowledge} onPay={onPayBilling} />
      )}
      <BrandHeader />
      <section className="home-user">
        <img className="home-user-icon" src={me.iconUrl} alt="" />
        <div className="home-user-text">
          <p className="home-user-name">{me.name}さん</p>
          {/* 口座が2つ以上ある場合だけ選択欄を出す */}
          {me.accounts.length > 1 && account ? (
            <select
              className="home-account-select"
              aria-label="表示する口座"
              value={account.accountNumber}
              onChange={(e) => onSelectAccount(e.target.value)}
            >
              {me.accounts.map((a) => (
                <option key={a.accountNumber} value={a.accountNumber}>
                  {formatAccount(a)}
                </option>
              ))}
            </select>
          ) : (
            <p className="home-user-account">{account ? formatAccount(account) : '口座がありません'}</p>
          )}
        </div>
        <button type="button" className="home-logout" onClick={onLogout}>
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 3H4v18h6M10 12h11m-4-4 4 4-4 4" />
          </svg>
          ログアウト
        </button>
      </section>

      <section className="home-balance" aria-label="残高">
        <p className="home-balance-label">
          <img src={wallet} alt="" />
          残高
        </p>
        <p className="home-balance-amount">
          {account ? yen.format(account.balance) : '-'}
          <span className="home-balance-unit">円</span>
        </p>
      </section>

      <section className="home-actions">
        <button type="button" className="home-round-button" onClick={onSend} disabled={!account}>
          <ActionArrow />
          送る
        </button>
        <button type="button" className="home-round-button" onClick={onReceive} disabled={!account}>
          <ActionArrow reversed />
          もらう
        </button>
      </section>

      <button type="button" className="secondary-button home-history-button" onClick={onHistory}>
        取引履歴
        <span className="chevron" aria-hidden="true" />
      </button>

      <section className="home-billings" aria-labelledby="home-billings-title">
        <h2 id="home-billings-title">
          請求
          {billings.length > 0 && <span>{billings.length}件</span>}
        </h2>
        {billings.length > 0 ? (
          <ul>
            {billings.map((billing) => (
              <li key={billing.id}>
                <button
                  type="button"
                  className="home-billing-button"
                  onClick={() => onSelectBilling(billing)}
                >
                  <img className="home-billing-icon" src={billing.requester.iconUrl} alt="" />
                  <span className="home-billing-name">
                    {billing.requester.name}
                    <small>さんから</small>
                  </span>
                  <span className="home-billing-amount">{yen.format(billing.amount)}円</span>
                  <span className="chevron" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="home-billings-empty">請求はありません</p>
        )}
      </section>
    </main>
  )
}

function ActionArrow({ reversed = false }: { reversed?: boolean }) {
  return (
    <svg aria-hidden="true" width="38" height="30" viewBox="0 0 38 30" fill="none"
      stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={reversed ? 'M34 15H4L15 4M4 15l11 11' : 'M4 15h30L23 4m11 11L23 26'} />
    </svg>
  )
}
