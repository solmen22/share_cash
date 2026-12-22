import { useEffect, useState } from 'react'
import type { Recipient } from './types'
import { HomeScreen } from './screens/HomeScreen'
import { SendScreen } from './screens/SendScreen'
import { TransferScreen } from './screens/TransferScreen'
import { RequestDetailScreen } from './screens/RequestDetailScreen'
import { RequestPaymentScreen } from './screens/RequestPaymentScreen'
import { TransferCompleteScreen } from './screens/TransferCompleteScreen'
import { ReceiveScreen, type RequestDraft } from './screens/ReceiveScreen'
import { RequestConfirmScreen, type RequestPayload } from './screens/RequestConfirmScreen'
import { RequestCompleteScreen } from './screens/RequestCompleteScreen'
import { dummyUser } from './data/dummyUser'
import { recipients } from './data/recipients'
import { getUnpaidRequests } from './data/paymentRequests'

type CompletedTransfer = {
  recipient: Recipient
  amount: number
  message: string
  completedAt: string
}

type CompletedRequest = {
  payload: RequestPayload
  recipient: Recipient
  amount: number
  message: string
  requestedAt: string
}

function App() {
  const [route, setRoute] = useState(window.location.hash)
  // サーバーができるまでは画面の中だけで残高を持つ。再読み込みすると仮データの値に戻る
  const [balance, setBalance] = useState(dummyUser.balance)
  // 支払いが終わった請求の id。サーバーができたら isComplete の値で判定する
  const [paidRequestIds, setPaidRequestIds] = useState<string[]>([])
  const [completedTransfer, setCompletedTransfer] = useState<CompletedTransfer | null>(null)
  const [requestDraft, setRequestDraft] = useState<RequestDraft | null>(null)
  const [selectedRequestRecipient, setSelectedRequestRecipient] = useState<Recipient | null>(null)
  const [completedRequest, setCompletedRequest] = useState<CompletedRequest | null>(null)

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
        completedAt={completedTransfer.completedAt}
        onHome={() => { window.location.hash = '' }}
      />
    )
  }

  // 再読み込みなどで入力内容が失われた状態で請求先の選択画面を開いた場合は、入力からやり直す
  if (route === '#receive' || (route === '#receive/select' && !requestDraft)) {
    return (
      <ReceiveScreen
        user={{ ...dummyUser, balance }}
        initialDraft={requestDraft}
        onBack={() => { window.location.hash = '' }}
        onSelectPerson={(draft) => {
          setRequestDraft(draft)
          window.location.hash = 'receive/select'
        }}
      />
    )
  }

  if (route === '#receive/select') {
    return (
      <SendScreen
        recipients={recipients}
        title="請求先を選択"
        selectedRecipientId={selectedRequestRecipient?.id}
        onBack={() => { window.location.hash = 'receive' }}
        onSelect={(recipient) => {
          setSelectedRequestRecipient(recipient)
          setCompletedRequest(null)
          window.location.hash = 'receive/confirm'
        }}
      />
    )
  }

  if (route === '#receive/confirm' && requestDraft && selectedRequestRecipient) {
    return (
      <RequestConfirmScreen
        user={{ ...dummyUser, balance }}
        recipient={selectedRequestRecipient}
        draft={requestDraft}
        onBack={() => { window.location.hash = 'receive/select' }}
        onConfirm={(payload) => {
          setCompletedRequest({
            payload,
            recipient: selectedRequestRecipient,
            amount: requestDraft.amount,
            message: requestDraft.message,
            requestedAt: new Date().toISOString(),
          })
          // 完了画面用に内容を保存したので、次回の請求入力は空欄から始める
          setRequestDraft(null)
          setSelectedRequestRecipient(null)
          // 現在の確認画面の履歴をホームに置き換えてから完了画面を開く。
          // これで完了画面からブラウザの戻るを押しても確認画面ではなくホームへ戻る
          window.history.replaceState(null, '', '#')
          window.location.hash = 'receive/complete'
        }}
      />
    )
  }

  if (route === '#receive/complete' && completedRequest) {
    return (
      <RequestCompleteScreen
        recipient={completedRequest.recipient}
        amount={completedRequest.amount}
        message={completedRequest.message}
        requestedAt={completedRequest.requestedAt}
        onHome={() => {
          setCompletedRequest(null)
          window.location.replace('#')
        }}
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
            onComplete={({ amount, message, newBalance, completedAt }) => {
              setBalance(newBalance)
              setCompletedTransfer({ recipient, amount, message, completedAt })
              // 完了後にブラウザの戻るで送金画面へ戻らないよう、履歴を置き換える
              window.location.replace('#complete')
            }}
          />
        )}
      </>
    )
  }

  const user = { ...dummyUser, balance }
  const requests = getUnpaidRequests(user.accountNumber).filter(
    ({ id }) => !paidRequestIds.includes(id),
  )

  const payingRequest = requests.find(({ id }) => route === `#request/${id}/pay`)
  if (payingRequest) {
    return (
      <RequestPaymentScreen
        key={payingRequest.id}
        user={user}
        request={payingRequest}
        onBack={() => { window.location.hash = `request/${payingRequest.id}` }}
        onComplete={({ amount, message, newBalance, completedAt }) => {
          setBalance(newBalance)
          setPaidRequestIds((ids) => [...ids, payingRequest.id])
          setCompletedTransfer({ recipient: payingRequest.requester, amount, message, completedAt })
          // 完了後にブラウザの戻るで支払い画面へ戻らないよう、履歴を置き換える
          window.location.replace('#complete')
        }}
      />
    )
  }

  const request = requests.find(({ id }) => route === `#request/${id}`)
  if (request) {
    return (
      <RequestDetailScreen
        request={request}
        onBack={() => { window.location.hash = '' }}
        onPay={() => { window.location.hash = `request/${request.id}/pay` }}
      />
    )
  }

  return (
    <HomeScreen
      user={user}
      requests={requests}
      onSend={() => { window.location.hash = 'send' }}
      onReceive={() => { window.location.hash = 'receive' }}
      onHistory={() => console.log('履歴')}
      onSelectRequest={({ id }) => { window.location.hash = `request/${id}` }}
    />
  )
}

export default App
