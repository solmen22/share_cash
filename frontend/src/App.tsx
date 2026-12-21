import { useState } from 'react'
import type { Recipient } from './types'
import { HomeScreen } from './screens/HomeScreen'
import { SendScreen } from './screens/SendScreen'
import { TransferScreen } from './screens/TransferScreen'
import { TransferCompleteScreen } from './screens/TransferCompleteScreen'
import { RecipientCard } from './components/RecipientCard'
import { dummyUser } from './data/dummyUser'
import { dummyRecipients } from './data/dummyRecipients'

type Screen =
  | { name: 'home' }
  | { name: 'send' }
  | { name: 'transfer'; recipient: Recipient }
  | { name: 'complete'; recipient: Recipient; amount: number; message: string }

function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  // サーバーができるまでは画面の中だけで残高を持つ。再読み込みすると仮データの値に戻る
  const [balance, setBalance] = useState(dummyUser.balance)

  const selectRecipient = (recipient: Recipient) => setScreen({ name: 'transfer', recipient })

  if (screen.name === 'send') {
    return (
      <>
        <SendScreen onBack={() => setScreen({ name: 'home' })} />
        {/* 仮：相手を選ぶ画面（手順2・3）ができるまでの動作確認用。完成したら削除し、SendScreen から selectRecipient を呼ぶ */}
        <div style={{ display: 'grid', gap: 8, padding: '0 20px 40px' }}>
          {dummyRecipients.map((recipient) => (
            <RecipientCard
              key={recipient.id}
              recipient={recipient}
              onClick={() => selectRecipient(recipient)}
            />
          ))}
        </div>
      </>
    )
  }

  if (screen.name === 'transfer') {
    return (
      <TransferScreen
        balance={balance}
        recipient={screen.recipient}
        onBack={() => setScreen({ name: 'send' })}
        onComplete={({ amount, message, newBalance }) => {
          setBalance(newBalance)
          setScreen({ name: 'complete', recipient: screen.recipient, amount, message })
        }}
      />
    )
  }

  if (screen.name === 'complete') {
    return (
      <TransferCompleteScreen
        recipient={screen.recipient}
        amount={screen.amount}
        message={screen.message}
        onHome={() => setScreen({ name: 'home' })}
      />
    )
  }

  return (
    <HomeScreen
      user={{ ...dummyUser, balance }}
      onSend={() => setScreen({ name: 'send' })}
      onReceive={() => console.log('もらう')}
      onHistory={() => console.log('履歴')}
    />
  )
}

export default App
