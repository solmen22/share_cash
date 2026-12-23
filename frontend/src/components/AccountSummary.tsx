import type { Account, Me } from '../types'
import { formatAccount, yen } from '../format'
import './AccountSummary.css'

type Props = {
  me: Me
  account: Account
}

// 自分の名前、口座、残高を表示するカード
export function AccountSummary({ me, account }: Props) {
  return (
    <section className="account-summary" aria-label="自分の口座情報">
      <img className="account-summary-icon" src={me.iconUrl} alt="" />
      <div className="account-summary-detail">
        <p className="account-summary-name">{me.name}さん</p>
        <p className="account-summary-number">{formatAccount(account)}</p>
      </div>
      <p className="account-summary-balance">
        残高 <span>{yen.format(account.balance)}円</span>
      </p>
    </section>
  )
}
