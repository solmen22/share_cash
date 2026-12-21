import { useEffect, useState } from 'react'
import { HomeScreen } from './screens/HomeScreen'
import { SendScreen } from './screens/SendScreen'
import { dummyUser } from './data/dummyUser'
import { recipients } from './data/recipients'

function App() {
  const [route, setRoute] = useState(window.location.hash)

  useEffect(() => {
    const handleRouteChange = () => setRoute(window.location.hash)
    window.addEventListener('hashchange', handleRouteChange)
    return () => window.removeEventListener('hashchange', handleRouteChange)
  }, [])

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
        {/* 金額入力画面の実装時に、この main を置き換えて recipient を渡す */}
        {recipient && <main aria-label={`${recipient.name}さんへの送金`} />}
      </>
    )
  }

  return (
    <HomeScreen
      user={dummyUser}
      onSend={() => { window.location.hash = 'send' }}
      onReceive={() => console.log('もらう')}
      onHistory={() => console.log('履歴')}
    />
  )
}

export default App
