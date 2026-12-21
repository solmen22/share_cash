import { HomeScreen } from './screens/HomeScreen'
import { dummyUser } from './data/dummyUser'

function App() {
  // 送る・もらう・履歴の画面ができたら、ここで画面を切り替える
  return (
    <HomeScreen
      user={dummyUser}
      onSend={() => console.log('送る')}
      onReceive={() => console.log('もらう')}
      onHistory={() => console.log('履歴')}
    />
  )
}

export default App
