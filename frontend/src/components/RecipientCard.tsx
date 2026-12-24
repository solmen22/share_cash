import type { Recipient } from '../types'
import { formatAccount } from '../format'
import './RecipientCard.css'

type Props = {
  recipient: Pick<Recipient, 'name' | 'iconUrl'> & Partial<Pick<Recipient, 'accounts'>>
  selected?: boolean
  // 指定すると押せるカードになり、右端に矢印を表示する
  onClick?: () => void
}

export function RecipientCard({ recipient, onClick, selected }: Props) {
  const content = (
    <>
      <img className="recipient-card-icon" src={recipient.iconUrl} alt="" />
      <span className="recipient-card-name">
        {recipient.name}
        <small>さん</small>
        {onClick && recipient.accounts?.length === 1 && (
          <span className="recipient-card-account">{formatAccount(recipient.accounts[0])}</span>
        )}
      </span>
      {onClick && <span className="chevron" aria-hidden="true" />}
    </>
  )

  if (onClick) {
    return (
      <button type="button" className="recipient-card" aria-pressed={selected} onClick={onClick}>
        {content}
      </button>
    )
  }
  return <div className="recipient-card">{content}</div>
}
