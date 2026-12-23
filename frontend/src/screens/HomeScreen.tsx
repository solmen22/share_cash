import type { Account, Billing, Me } from '../types'
import { formatAccount, yen } from '../format'
import { BillingReminder } from '../components/BillingReminder'
import arrowRight from '../assets/icons/arrow-right.png'
import chevronRight from '../assets/icons/chevron-right.png'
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
  // 検証用：ユーザー選択画面に戻る
  onChangeUser: () => void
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
  onChangeUser,
}: Props) {
  return (
    <main className="home">
      {reminders.length > 0 && (
        <BillingReminder billings={reminders} onAcknowledge={onAcknowledge} onPay={onPayBilling} />
      )}
      <button type="button" className="home-change-user" onClick={onChangeUser}>
        ユーザーを切り替える（検証用）
      </button>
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
      </section>

      <section className="home-balance" aria-label="残高">
        <p className="home-balance-amount">
          {account ? yen.format(account.balance) : '-'}
          <span className="home-balance-unit">円</span>
        </p>
        <p className="home-balance-label">
          <img src={wallet} alt="" />
          残高
        </p>
      </section>

      <section className="home-actions">
        <button type="button" className="home-round-button" onClick={onSend} disabled={!account}>
          <img src={arrowRight} alt="" />
          送る
        </button>
        <button type="button" className="home-round-button" onClick={onReceive} disabled={!account}>
          <img className="home-icon-flip" src={arrowRight} alt="" />
          もらう
        </button>
      </section>

      <button type="button" className="home-history-button" onClick={onHistory}>
        履歴
        <img src={chevronRight} alt="" />
      </button>

      <section className="home-billings" aria-labelledby="home-billings-title">
        <h2 id="home-billings-title">請求</h2>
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
                  <img className="home-billing-chevron" src={chevronRight} alt="" />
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
