import type { Recipient } from '../data/recipients'
import chevron from '../assets/icons/chevron-right.png'
import './SendScreen.css'

type Props = {
  recipients: Recipient[]
  onBack: () => void
  onSelect: (recipient: Recipient) => void
}

export function SendScreen({ recipients, onBack, onSelect }: Props) {
  return (
    <main className="send">
      <header className="send-header">
        <button type="button" className="send-back-button" onClick={onBack}>
          <img src={chevron} alt="" />
          戻る
        </button>
        <h1>送金先を選択</h1>
      </header>
      <ul className="send-list" aria-label="送金先">
        {recipients.map((recipient) => (
          <li key={recipient.id}>
            <button
              type="button"
              className="send-recipient"
              onClick={() => onSelect(recipient)}
            >
              <img className="send-avatar" src={recipient.iconUrl} alt="" />
              <span>{recipient.name}<small>さん</small></span>
              <img className="send-chevron" src={chevron} alt="" />
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
