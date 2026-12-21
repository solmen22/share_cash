import type { User } from '../types'
import arrowRight from '../assets/icons/arrow-right.png'
import chevronRight from '../assets/icons/chevron-right.png'
import wallet from '../assets/icons/wallet.png'
import './HomeScreen.css'

type Props = {
  user: User
  onSend: () => void
  onReceive: () => void
  onHistory: () => void
}

const yen = new Intl.NumberFormat('ja-JP')

export function HomeScreen({ user, onSend, onReceive, onHistory }: Props) {
  return (
    <main className="home">
      <section className="home-user">
        <img className="home-user-icon" src={user.iconUrl} alt="" />
        <div>
          <p className="home-user-name">{user.name}さん</p>
          <p className="home-user-account">
            {user.branchName}
            {user.branchCode} {user.accountNumber}
          </p>
        </div>
      </section>

      <section className="home-balance" aria-label="残高">
        <p className="home-balance-amount">
          {yen.format(user.balance)}
          <span className="home-balance-unit">円</span>
        </p>
        <p className="home-balance-label">
          <img src={wallet} alt="" />
          残高
        </p>
      </section>

      <section className="home-actions">
        <button type="button" className="home-round-button" onClick={onSend}>
          <img src={arrowRight} alt="" />
          送る
        </button>
        <button type="button" className="home-round-button" onClick={onReceive}>
          <img className="home-icon-flip" src={arrowRight} alt="" />
          もらう
        </button>
      </section>

      <button type="button" className="home-history-button" onClick={onHistory}>
        履歴
        <img src={chevronRight} alt="" />
      </button>
    </main>
  )
}
