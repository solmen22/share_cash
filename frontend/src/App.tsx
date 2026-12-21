import { useState } from 'react'
import { HomeScreen } from './screens/HomeScreen'
import { SendScreen } from './screens/SendScreen'
import { dummyUser } from './data/dummyUser'

type Screen = 'home' | 'send'

function App() {
  const [screen, setScreen] = useState<Screen>('home')

  if (screen === 'send') {
    return <SendScreen onBack={() => setScreen('home')} />
  }

  return (
    <HomeScreen
      user={dummyUser}
      onSend={() => setScreen('send')}
      onReceive={() => console.log('もらう')}
      onHistory={() => console.log('履歴')}
    />
  )
}

export default App
