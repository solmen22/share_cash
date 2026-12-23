import { useCallback, useEffect, useState } from 'react'
import type { Billing, Me, Recipient } from './types'
import { ApiError, fetchMe, fetchRecipients } from './api/client'
import { fetchBillings } from './api/billing'
import type { SendMoneyResult } from './api/transfer'
import { formatAccount } from './format'
import { HomeScreen } from './screens/HomeScreen'
import { SendScreen } from './screens/SendScreen'
import { TransferScreen } from './screens/TransferScreen'
import { BillingDetailScreen } from './screens/BillingDetailScreen'
import { BillingPaymentScreen } from './screens/BillingPaymentScreen'
import { TransferCompleteScreen } from './screens/TransferCompleteScreen'
import { StatusScreen } from './screens/StatusScreen'

type CompletedTransfer = {
  recipient: Recipient
  result: SendMoneyResult
}

function App() {
  const [route, setRoute] = useState(window.location.hash)
  const [me, setMe] = useState<Me | null>(null)
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [billings, setBillings] = useState<Billing[]>([])
  const [loadError, setLoadError] = useState('')
  // ホーム画面で表示している自分の口座。送金元の初期値にも使う
  const [selectedAccountNumber, setSelectedAccountNumber] = useState<string | null>(null)
  const [completedTransfer, setCompletedTransfer] = useState<CompletedTransfer | null>(null)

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

  // 値を増やすと、自分の情報、送金相手の一覧、自分宛ての請求を読み込み直す
  const [loadCount, setLoadCount] = useState(0)

  useEffect(() => {
    // 画面を閉じた後や読み込み直した後に、古い通信の結果で上書きしないようにする
    let ignore = false
    Promise.all([fetchMe(), fetchRecipients(), fetchBillings()])
      .then(([nextMe, nextRecipients, nextBillings]) => {
        if (ignore) return
        applyMe(nextMe)
        setRecipients(nextRecipients)
        setBillings(nextBillings)
        setLoadError('')
      })
      .catch((error: unknown) => {
        if (ignore) return
        setLoadError(error instanceof ApiError ? error.message : '読み込みに失敗しました')
      })
    return () => {
      ignore = true
    }
  }, [loadCount, applyMe])

  if (loadError) {
    return (
      <StatusScreen
        message={loadError}
        onRetry={() => {
          setLoadError('')
          setLoadCount((n) => n + 1)
        }}
      />
    )
  }
  if (!me) {
    return <StatusScreen message="読み込み中…" />
  }

  // 送金または請求の支払いが終わったときの処理
  function completeTransfer(recipient: Recipient, result: SendMoneyResult) {
    if (!me) return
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
        completedAt={result.completedAt}
        fromAccountLabel={me.accounts.length > 1 && fromAccount ? formatAccount(fromAccount) : null}
        toAccountLabel={recipient.accounts.length > 1 && toAccount ? formatAccount(toAccount) : null}
        onHome={() => { window.location.hash = '' }}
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
            onComplete={(result) => completeTransfer(recipient, result)}
          />
        )}
      </>
    )
  }

  const payingBilling = billings.find(({ id }) => route === `#billing/${id}/pay`)
  if (selectedAccount && payingBilling) {
    const { id, requester, toAccount } = payingBilling
    return (
      <BillingPaymentScreen
        key={id}
        me={me}
        initialFromAccountNumber={selectedAccount.accountNumber}
        billing={payingBilling}
        onBack={() => { window.location.hash = `billing/${id}` }}
        onComplete={(result) => {
          setBillings((current) => current.filter((b) => b.id !== id))
          completeTransfer(
            recipients.find((r) => r.id === requester.id) ?? { ...requester, accounts: [toAccount] },
            result,
          )
        }}
      />
    )
  }

  const billing = billings.find(({ id }) => route === `#billing/${id}`)
  if (billing) {
    return (
      <BillingDetailScreen
        billing={billing}
        onBack={() => { window.location.hash = '' }}
        onPay={() => { window.location.hash = `billing/${billing.id}/pay` }}
      />
    )
  }

  return (
    <HomeScreen
      me={me}
      account={selectedAccount}
      billings={billings}
      onSelectAccount={setSelectedAccountNumber}
      onSend={() => { window.location.hash = 'send' }}
      onReceive={() => console.log('もらう')}
      onHistory={() => console.log('履歴')}
      onSelectBilling={({ id }) => { window.location.hash = `billing/${id}` }}
    />
  )
}

export default App
