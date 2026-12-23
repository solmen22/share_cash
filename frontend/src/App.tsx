import { useCallback, useEffect, useState } from 'react'
import type { DevUser, Me, Recipient } from './types'
import { ApiError, fetchMe, fetchRecipients } from './api/client'
import type { SendMoneyResult } from './api/transfer'
import type { Billing } from './api/billing'
import { formatAccount } from './format'
import { HomeScreen } from './screens/HomeScreen'
import { SendScreen } from './screens/SendScreen'
import { TransferScreen } from './screens/TransferScreen'
import { TransferCompleteScreen } from './screens/TransferCompleteScreen'
import { StatusScreen } from './screens/StatusScreen'
import { HistoryScreen } from './screens/HistoryScreen'
import { UserSelectScreen } from './screens/UserSelectScreen'
import { loadDevUserId, saveDevUserId } from './devUser'
import { ReceiveScreen, type RequestDraft } from './screens/ReceiveScreen'
import { RequestConfirmScreen } from './screens/RequestConfirmScreen'
import { RequestCompleteScreen } from './screens/RequestCompleteScreen'

type CompletedTransfer = {
  recipient: Recipient
  result: SendMoneyResult
}

type CompletedRequest = {
  recipient: Recipient
  billing: Billing
}

function App() {
  const [route, setRoute] = useState(window.location.hash)
  // 検証用に選んだユーザーの id。選ぶまではユーザー選択画面を表示する
  const [devUserId, setDevUserId] = useState<string | null>(loadDevUserId)
  const [me, setMe] = useState<Me | null>(null)
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [loadError, setLoadError] = useState('')
  // ホーム画面で表示している自分の口座。送金元の初期値にも使う
  const [selectedAccountNumber, setSelectedAccountNumber] = useState<string | null>(null)
  const [completedTransfer, setCompletedTransfer] = useState<CompletedTransfer | null>(null)

  // 請求の入力内容と請求先。請求先の選択画面や確認画面から戻っても残す
  const [requestDraft, setRequestDraft] = useState<RequestDraft | null>(null)
  const [requestRecipientId, setRequestRecipientId] = useState<string | null>(null)
  const [completedRequest, setCompletedRequest] = useState<CompletedRequest | null>(null)

  useEffect(() => {
    const handleRouteChange = () => setRoute(window.location.hash)
    window.addEventListener('hashchange', handleRouteChange)
    return () => window.removeEventListener('hashchange', handleRouteChange)
  }, [])

  const applyMe = useCallback((next: Me) => {
    setMe(next)
    // 選んでいた口座がなくなった場合は、最初の口座を表示する
    setSelectedAccountNumber((current) =>
      next.accounts.some((a) => a.accountNumber === current) ? current : (next.accounts[0]?.accountNumber ?? null),
    )
  }, [])

  // 値を増やすと、自分の情報と送金相手の一覧を読み込み直す
  const [loadCount, setLoadCount] = useState(0)

  useEffect(() => {
    if (!devUserId) return
    // 画面を閉じた後、読み込み直した後、ユーザーを切り替えた後に、古い通信の結果で上書きしないようにする
    let ignore = false
    Promise.all([fetchMe(), fetchRecipients()])
      .then(([nextMe, nextRecipients]) => {
        if (ignore) return
        applyMe(nextMe)
        setRecipients(nextRecipients)
        setLoadError('')
      })
      .catch((error: unknown) => {
        if (ignore) return
        setLoadError(error instanceof ApiError ? error.message : '読み込みに失敗しました')
      })
    return () => {
      ignore = true
    }
  }, [loadCount, applyMe, devUserId])

  // 検証用：操作するユーザーを切り替える。null ならユーザー選択画面に戻る
  const switchUser = (user: DevUser | null) => {
    saveDevUserId(user?.id ?? null)
    setDevUserId(user?.id ?? null)
    setMe(null)
    setRecipients([])
    setLoadError('')
    setSelectedAccountNumber(null)
    setCompletedTransfer(null)
    // 前のユーザーで入力していた請求の内容を引き継がない
    setRequestDraft(null)
    setRequestRecipientId(null)
    setCompletedRequest(null)
    window.location.hash = ''
  }

  if (!devUserId) {
    return <UserSelectScreen onSelect={switchUser} />
  }
  if (loadError) {
    return (
      <StatusScreen
        message={loadError}
        onRetry={() => {
          setLoadError('')
          setLoadCount((n) => n + 1)
        }}
        onChangeUser={() => switchUser(null)}
      />
    )
  }
  if (!me) {
    return <StatusScreen message="読み込み中…" />
  }

  const selectedAccount = me.accounts.find((a) => a.accountNumber === selectedAccountNumber) ?? null

  // 再読み込みなどで送金結果が失われた状態で完了画面を開いた場合は、ホームを表示する
  if (route === '#complete' && completedTransfer) {
    const { recipient, result } = completedTransfer
    const toAccount = recipient.accounts.find((a) => a.accountNumber === result.toBankAccountNumber)
    const fromAccount = me.accounts.find((a) => a.accountNumber === result.fromBankAccountNumber)
    return (
      <TransferCompleteScreen
        recipient={recipient}
        amount={result.amount}
        message={result.message}
        fromAccountLabel={me.accounts.length > 1 && fromAccount ? formatAccount(fromAccount) : null}
        toAccountLabel={recipient.accounts.length > 1 && toAccount ? formatAccount(toAccount) : null}
        onHome={() => { window.location.hash = '' }}
      />
    )
  }

  if (route === '#history') {
    return <HistoryScreen hasMultipleAccounts={me.accounts.length > 1} onBack={() => { window.location.hash = '' }} />
  }

  if (selectedAccount && route.startsWith('#receive')) {
    if (route === '#receive/complete' && completedRequest) {
      const { recipient, billing } = completedRequest
      return (
        <RequestCompleteScreen
          recipient={recipient}
          amount={billing.amount}
          message={billing.message}
          requestedAt={billing.createdAt}
          onHome={() => { window.location.replace('#') }}
        />
      )
    }

    // 再読み込みなどで入力内容が失われた状態で先の画面を開いた場合は、入力からやり直す
    if (requestDraft && route === '#receive/select') {
      return (
        <SendScreen
          recipients={recipients}
          title="請求先を選択"
          selectedRecipientId={requestRecipientId ?? undefined}
          onBack={() => { window.location.hash = 'receive' }}
          onSelect={({ id }) => {
            setRequestRecipientId(id)
            window.location.hash = 'receive/confirm'
          }}
        />
      )
    }

    const payer = recipients.find(({ id }) => id === requestRecipientId)
    if (requestDraft && payer && route === '#receive/confirm') {
      return (
        <RequestConfirmScreen
          me={me}
          account={selectedAccount}
          recipient={payer}
          draft={requestDraft}
          onBack={() => { window.location.hash = 'receive/select' }}
          onComplete={(billing) => {
            setCompletedRequest({ recipient: payer, billing })
            // 次の請求は空欄から始める
            setRequestDraft(null)
            setRequestRecipientId(null)
            // 確認画面の履歴をホームに置き換えてから完了画面を開き、戻る操作で確認画面に戻らないようにする
            window.history.replaceState(null, '', '#')
            window.location.hash = 'receive/complete'
          }}
        />
      )
    }

    return (
      <ReceiveScreen
        me={me}
        account={selectedAccount}
        onSelectAccount={setSelectedAccountNumber}
        initialDraft={requestDraft}
        onBack={() => {
          setRequestDraft(null)
          setRequestRecipientId(null)
          window.location.hash = ''
        }}
        onSelectPerson={(draft) => {
          setRequestDraft(draft)
          window.location.hash = 'receive/select'
        }}
      />
    )
  }

  const recipient = recipients.find(({ id }) => route === `#send/${id}`)
  if (selectedAccount && (route === '#send' || recipient)) {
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
            accounts={me.accounts}
            initialFromAccountNumber={selectedAccount.accountNumber}
            recipient={recipient}
            onBack={() => { window.location.hash = 'send' }}
            onComplete={(result) => {
              // 送金後の残高をすぐに表示し、その後サーバーから最新の情報を取り直す
              applyMe({
                ...me,
                accounts: me.accounts.map((a) =>
                  a.accountNumber === result.fromBankAccountNumber ? { ...a, balance: result.fromBalance } : a,
                ),
              })
              void fetchMe().then(applyMe).catch(() => {})
              setCompletedTransfer({ recipient, result })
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
      me={me}
      account={selectedAccount}
      onSelectAccount={setSelectedAccountNumber}
      onSend={() => { window.location.hash = 'send' }}
      onReceive={() => { window.location.hash = 'receive' }}
      onHistory={() => { window.location.hash = 'history' }}
      onChangeUser={() => switchUser(null)}
    />
  )
}

export default App
