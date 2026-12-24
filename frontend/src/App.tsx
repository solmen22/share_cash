import { useCallback, useEffect, useState } from 'react'
import type { Billing, HistoryItem, Me, PaymentLink, Recipient } from './types'
import { ApiError, fetchMe, fetchRecipients, setUnauthorizedHandler } from './api/client'
import { logout } from './api/auth'
import { fetchBillings, payBilling } from './api/billing'
import { payPaymentLink } from './api/paymentLink'
import type { SendMoneyResult } from './api/transfer'
import type { CreatedBilling } from './api/billing'
import { formatAccount } from './format'
import { HomeScreen } from './screens/HomeScreen'
import { SendScreen } from './screens/SendScreen'
import { TransferScreen } from './screens/TransferScreen'
import { BillingDetailScreen } from './screens/BillingDetailScreen'
import { BillingDeniedScreen } from './screens/BillingDeniedScreen'
import { BillingPaymentScreen } from './screens/BillingPaymentScreen'
import { TransferCompleteScreen } from './screens/TransferCompleteScreen'
import { StatusScreen } from './screens/StatusScreen'
import { PaymentLinkScreen } from './screens/PaymentLinkScreen'
import { HistoryScreen } from './screens/HistoryScreen'
import { UserSelectScreen } from './screens/UserSelectScreen'
import { LoginScreen } from './screens/LoginScreen'
import { ReceiveScreen, type RequestDraft } from './screens/ReceiveScreen'
import { RequestConfirmScreen } from './screens/RequestConfirmScreen'
import { RequestCompleteScreen } from './screens/RequestCompleteScreen'

type CompletedTransfer = {
  recipient: Recipient
  result: SendMoneyResult
}

type CompletedRequest = {
  recipient: Recipient
  billing: CreatedBilling
}

function App() {
  const [route, setRoute] = useState(window.location.hash)
  // ログインの状態。起動直後は確かめている途中（null）。API が 401 を返したら false にしてログイン画面を出す
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null)
  // ログインしていないときに、検証用の簡易ログインの画面を開いているか
  const [showDevLogin, setShowDevLogin] = useState(false)
  const [me, setMe] = useState<Me | null>(null)
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [billings, setBillings] = useState<Billing[]>([])
  // 確認は今回の起動中だけ有効。再読み込みやログインし直したときに再度通知する
  const [reminderAcknowledged, setReminderAcknowledged] = useState(false)
  const [loadError, setLoadError] = useState('')
  // ホーム画面で表示している自分の口座。送金元の初期値にも使う
  const [selectedAccountNumber, setSelectedAccountNumber] = useState<string | null>(null)
  const [resend, setResend] = useState<HistoryItem | null>(null)
  const [completedTransfer, setCompletedTransfer] = useState<CompletedTransfer | null>(null)
  const [denial, setDenial] = useState<{ billing: Billing; deniedAt: string } | null>(null)

  // 請求の入力内容と請求先。請求先の選択画面や確認画面から戻っても残す
  const [requestDraft, setRequestDraft] = useState<RequestDraft | null>(null)
  const [requestRecipientId, setRequestRecipientId] = useState<string | null>(null)
  const [completedRequest, setCompletedRequest] = useState<CompletedRequest | null>(null)

  // 支払いに進んだ請求リンクと、この画面で発行した直後のリンクの id
  const [payingLink, setPayingLink] = useState<PaymentLink | null>(null)
  const [createdLinkId, setCreatedLinkId] = useState<string | null>(null)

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

  // 起動時と、ログインした後、「もう一度読み込む」を押した後に読み込む。
  // 起動時はこの読み込みの結果でログイン済みかどうかを判断する（401 なら下の処理でログイン画面に移る）
  useEffect(() => {
    // 画面を閉じた後、読み込み直した後、ログインし直した後に、古い通信の結果で上書きしないようにする
    let ignore = false
    Promise.all([fetchMe(), fetchRecipients(), fetchBillings()])
      .then(([nextMe, nextRecipients, nextBillings]) => {
        if (ignore) return
        applyMe(nextMe)
        setRecipients(nextRecipients)
        setBillings(nextBillings)
        setLoadError('')
        setLoggedIn(true)
      })
      .catch((error: unknown) => {
        if (ignore) return
        // 401 はログイン画面に移る処理（setUnauthorizedHandler）で扱う
        if (error instanceof ApiError && error.status === 401) return
        setLoadError(error instanceof ApiError ? error.message : '読み込みに失敗しました')
      })
    return () => {
      ignore = true
    }
  }, [loadCount, applyMe])

  // ログアウトした後や、ほかのユーザーでログインし直す前に、前のユーザーの情報と入力途中の内容を消す
  const clearUserState = useCallback(() => {
    setMe(null)
    setRecipients([])
    // 前のユーザー宛ての請求を引き継がない
    setBillings([])
    setReminderAcknowledged(false)
    setLoadError('')
    setSelectedAccountNumber(null)
    setResend(null)
    setCompletedTransfer(null)
    setDenial(null)
    // 前のユーザーで入力していた請求の内容を引き継がない
    setRequestDraft(null)
    setRequestRecipientId(null)
    setCompletedRequest(null)
    setPayingLink(null)
    setCreatedLinkId(null)
  }, [])

  // どの画面の通信でも、401 が返ったらログイン画面に移る。表示していた画面のハッシュは変えず、
  // ログインした後にその画面に戻る（リンクを開いたときに未ログインだった場合も同じ）
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearUserState()
      setShowDevLogin(false)
      setLoggedIn(false)
    })
    return () => setUnauthorizedHandler(null)
  }, [clearUserState])

  const handleLoggedIn = () => {
    clearUserState()
    setShowDevLogin(false)
    setLoggedIn(null)
    setLoadCount((n) => n + 1)
  }

  // ログアウトした後は、次にログインしたときにホームを表示する
  const handleLogout = () => {
    void logout()
      .catch(() => {})
      .finally(() => {
        clearUserState()
        setShowDevLogin(false)
        setLoggedIn(false)
        window.location.hash = ''
      })
  }

  if (loggedIn === false) {
    return showDevLogin ? (
      <UserSelectScreen onLoggedIn={handleLoggedIn} onBack={() => setShowDevLogin(false)} />
    ) : (
      <LoginScreen onLoggedIn={handleLoggedIn} onDevLogin={() => setShowDevLogin(true)} />
    )
  }
  if (loadError) {
    return (
      <StatusScreen
        message={loadError}
        onRetry={() => {
          setLoadError('')
          setLoadCount((n) => n + 1)
        }}
        onLogout={handleLogout}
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

  // 請求拒否完了画面
  if (denial && route === `#billing/${denial.billing.id}/denied`) {
    return (
      <BillingDeniedScreen
        billing={denial.billing}
        deniedAt={denial.deniedAt}
        onHome={() => { window.location.hash = '' }}
      />
    )
  }

  // 請求リンク
  const linkMatch = route.match(/^#link\/([^/]+)(\/pay)?$/)
  if (linkMatch) {
    const [, linkId, pay] = linkMatch
    const goHome = () => { window.location.hash = '' }

    // 請求リンクからの支払い画面
    if (pay && selectedAccount && payingLink?.id === linkId) {
      const { requester, toAccount } = payingLink
      return (
        <BillingPaymentScreen
          key={linkId}
          me={me}
          initialFromAccountNumber={selectedAccount.accountNumber}
          billing={payingLink}
          onPay={(from, message) => payPaymentLink(linkId, from, message)}
          onBack={() => { window.location.hash = `link/${linkId}` }}
          onComplete={(result) => {
            setPayingLink(null)
            completeTransfer(
              recipients.find((r) => r.id === requester.id) ?? {
                ...requester,
                accounts: [toAccount],
              },
              result,
            )
          }}
        />
      )
    }

    // 請求リンク詳細画面
    return (
      <PaymentLinkScreen
        key={linkId}
        linkId={linkId}
        justCreated={createdLinkId === linkId}
        onHome={() => {
          setCreatedLinkId(null)
          goHome()
        }}
        onPay={(link) => {
          setPayingLink(link)
          window.location.hash = `link/${link.id}/pay`
        }}
      />
    )
  }

  // 履歴画面・履歴からの再送金画面
  if (route === '#history' || route.startsWith('#history/send/')) {
    const item = resend && route === `#history/send/${resend.id}`
      ? resend
      : null

    const recipient = item &&
      recipients.find((r) => r.id === item.counterpart?.id)

    const toAccount = recipient?.accounts.find(
      (a) => a.accountNumber === item?.counterpartAccount?.accountNumber
    )

    const onBack = () => { window.location.hash = 'history' }

    if (item && (!recipient || !toAccount || !selectedAccount)) {
      return (
        <StatusScreen
          message="前回の送金先または送金元の口座が見つかりません"
          onRetry={onBack}
        />
      )
    }

    return (
      <>
        {/* 再送金から戻ったときも履歴の絞り込みを保つ */}
        <div hidden={!!item}>
          <HistoryScreen
            myName={me.name}
            hasMultipleAccounts={me.accounts.length > 1}
            onBack={() => { window.location.hash = '' }}
            onResend={(entry) => {
              setResend(entry)
              window.location.hash = `history/send/${entry.id}`
              window.scrollTo(0, 0)
            }}
          />
        </div>

        {item && recipient && toAccount && selectedAccount && (
          <TransferScreen
            key={item.id}
            accounts={me.accounts}
            initialFromAccountNumber={selectedAccount.accountNumber}
            recipient={recipient}
            resend={{
              toAccountNumber: toAccount.accountNumber,
              amount: item.amount,
            }}
            onBack={onBack}
            onComplete={(result) => completeTransfer(recipient, result)}
          />
        )}
      </>
    )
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
        onLinkCreated={(linkId) => {
          setRequestDraft(null)
          setRequestRecipientId(null)
          setCreatedLinkId(linkId)
          // 戻る操作で入力画面に戻らず、ホームに戻るようにする
          window.history.replaceState(null, '', '#')
          window.location.hash = `link/${linkId}`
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
            onComplete={(result) => completeTransfer(recipient, result)}
          />
        )}
      </>
    )
  }

  // API の新しい順をホームの通常一覧では保ち、通知用の配列だけ古い順にする
  const reminders = reminderAcknowledged ? [] : billings.filter((b) => b.elapsedDays >= 7).reverse()
  const payingBilling = billings.find(({ id }) => route === `#billing/${id}/pay`)
  if (selectedAccount && payingBilling) {
    const { id, requester, toAccount } = payingBilling
    return (
      <BillingPaymentScreen
        key={id}
        me={me}
        initialFromAccountNumber={selectedAccount.accountNumber}
        billing={payingBilling}
        onPay={(from, message) => payBilling({ billingId: id, fromBankAccountNumber: from, message })}
        onBack={() => { window.location.hash = reminders.includes(payingBilling) ? '' : `billing/${id}` }}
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
        key={billing.id}
        billing={billing}
        onBack={() => { window.location.hash = '' }}
        onPay={() => { window.location.hash = `billing/${billing.id}/pay` }}
        onDenied={(deniedAt) => {
          setBillings((current) => current.filter((b) => b.id !== billing.id))
          setDenial({ billing, deniedAt })
          window.location.replace(`#billing/${billing.id}/denied`)
        }}
      />
    )
  }

  return (
    <HomeScreen
      me={me}
      account={selectedAccount}
      billings={billings}
      reminders={reminders}
      onAcknowledge={() => setReminderAcknowledged(true)}
      onPayBilling={({ id }) => { window.location.hash = `billing/${id}/pay` }}
      onSelectAccount={setSelectedAccountNumber}
      onSend={() => { window.location.hash = 'send' }}
      onReceive={() => { window.location.hash = 'receive' }}
      onHistory={() => { window.location.hash = 'history' }}
      onLogout={handleLogout}
      onSelectBilling={({ id }) => { window.location.hash = `billing/${id}` }}
    />
  )
}

export default App
