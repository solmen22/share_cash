import type { Recipient } from '../types'
import { ScreenHeader } from '../components/ScreenHeader'
import { RecipientCard } from '../components/RecipientCard'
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
      <ScreenHeader title={title} onBack={onBack} />
      <ul className="send-list" aria-label={title}>
        {recipients.map((recipient) => (
          <li key={recipient.id}>
            <RecipientCard
              recipient={recipient}
              selected={selectedRecipientId ? recipient.id === selectedRecipientId : undefined}
              onClick={() => onSelect(recipient)}
            />
          </li>
        ))}
      </ul>
    </main>
  )
}
