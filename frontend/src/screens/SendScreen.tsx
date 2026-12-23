import type { Recipient } from '../types'
import chevron from '../assets/icons/chevron-right.png'
import './SendScreen.css'

type Props = {
  recipients: Recipient[]
  title?: string
  selectedRecipientId?: string
  onBack: () => void
  onSelect: (recipient: Recipient) => void
}

export function SendScreen({
  recipients,
  title = '送金先を選択',
  selectedRecipientId,
  onBack,
  onSelect,
}: Props) {
  return (
    <main className="send">
      <header className="send-header">
        <button type="button" className="send-back-button" onClick={onBack}>
          <img src={chevron} alt="" />
          戻る
        </button>
        <h1>{title}</h1>
      </header>
      <ul className="send-list" aria-label={title}>
        {recipients.map((recipient) => (
          <li key={recipient.id}>
            <button
              type="button"
              className={`send-recipient ${recipient.id === selectedRecipientId ? 'is-selected' : ''}`}
              aria-pressed={selectedRecipientId ? recipient.id === selectedRecipientId : undefined}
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
