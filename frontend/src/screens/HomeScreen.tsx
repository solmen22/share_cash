import type { PaymentRequest, User } from '../types'
import arrowRight from '../assets/icons/arrow-right.png'
import chevronRight from '../assets/icons/chevron-right.png'
import wallet from '../assets/icons/wallet.png'
import './HomeScreen.css'

type Props = {
  user: User
  requests: PaymentRequest[]
  onSend: () => void
  onReceive: () => void
  onHistory: () => void
  onSelectRequest: (request: PaymentRequest) => void
}

const yen = new Intl.NumberFormat('ja-JP')

export function HomeScreen({
  user,
  requests,
  onSend,
  onReceive,
  onHistory,
  onSelectRequest,
}: Props) {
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

      <section className="home-requests" aria-labelledby="home-requests-title">
        <h2 id="home-requests-title">請求</h2>
        {requests.length > 0 ? (
          <ul>
            {requests.map((request) => (
              <li key={request.id}>
                <button
                  type="button"
                  className="home-request-button"
                  onClick={() => onSelectRequest(request)}
                >
                  <img className="home-request-icon" src={request.requester.iconUrl} alt="" />
                  <span className="home-request-name">
                    {request.requester.name}
                    <small>さんから</small>
                  </span>
                  <span className="home-request-amount">{yen.format(request.amount)}円</span>
                  <img className="home-request-chevron" src={chevronRight} alt="" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="home-requests-empty">請求はありません</p>
        )}
      </section>
    </main>
  )
}
