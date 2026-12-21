import { useEffect, useState } from 'react'
import type { Recipient } from './types'
import { HomeScreen } from './screens/HomeScreen'
import { SendScreen } from './screens/SendScreen'
import { TransferScreen } from './screens/TransferScreen'
import { TransferCompleteScreen } from './screens/TransferCompleteScreen'
import { dummyUser } from './data/dummyUser'
import { recipients } from './data/recipients'

type CompletedTransfer = {
  recipient: Recipient
  amount: number
  message: string
}

function App() {
  const [route, setRoute] = useState(window.location.hash)
  // サーバーができるまでは画面の中だけで残高を持つ。再読み込みすると仮データの値に戻る
  const [balance, setBalance] = useState(dummyUser.balance)
  const [completedTransfer, setCompletedTransfer] = useState<CompletedTransfer | null>(null)

  useEffect(() => {
    const handleRouteChange = () => setRoute(window.location.hash)
    window.addEventListener('hashchange', handleRouteChange)
    return () => window.removeEventListener('hashchange', handleRouteChange)
  }, [])

  // 再読み込みなどで送金結果が失われた状態で完了画面を開いた場合は、ホームを表示する
  if (route === '#complete' && completedTransfer) {
    return (
      <TransferCompleteScreen
        recipient={completedTransfer.recipient}
        amount={completedTransfer.amount}
        message={completedTransfer.message}
        onHome={() => { window.location.hash = '' }}
      />
    )
  }

  const recipient = recipients.find(({ id }) => route === `#send/${id}`)
  if (route === '#send' || recipient) {
    return (
      <>
        {/* 戻ったときに一覧のスクロール位置を保つ */}
        <div hidden={!!recipient}>
          <SendScreen
            recipients={recipients}
            onBack={() => { window.location.hash = '' }}
            onSelect={({ id }) => { window.location.hash = `send/${id}` }}
          />
        </div>
        {recipient && (
          <TransferScreen
            key={recipient.id}
            balance={balance}
            recipient={recipient}
            onBack={() => { window.location.hash = 'send' }}
            onComplete={({ amount, message, newBalance }) => {
              setBalance(newBalance)
              setCompletedTransfer({ recipient, amount, message })
              // 完了後にブラウザの戻るで送金画面へ戻らないよう、履歴を置き換える
              window.location.replace('#complete')
            }}
          />
        )}
      </>
    )
  }

  return (
    <HomeScreen
      user={{ ...dummyUser, balance }}
      onSend={() => { window.location.hash = 'send' }}
      onReceive={() => console.log('もらう')}
      onHistory={() => console.log('履歴')}
    />
  )
}

export default App
