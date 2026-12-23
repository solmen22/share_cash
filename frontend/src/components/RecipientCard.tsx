import type { Recipient } from '../types'
import chevronRight from '../assets/icons/chevron-right.png'
import './RecipientCard.css'

type Props = {
  recipient: Pick<Recipient, 'name' | 'iconUrl'>
  // 指定すると押せるカードになり、右端に矢印を表示する
  onClick?: () => void
}

export function RecipientCard({ recipient, onClick }: Props) {
  const content = (
    <>
      <img className="recipient-card-icon" src={recipient.iconUrl} alt="" />
      <span className="recipient-card-name">
        {recipient.name}
        <small>さん</small>
      </span>
      {onClick && <img className="recipient-card-chevron" src={chevronRight} alt="" />}
    </>
  )

  if (onClick) {
    return (
      <button type="button" className="recipient-card" onClick={onClick}>
        {content}
      </button>
    )
  }
  return <div className="recipient-card">{content}</div>
}
