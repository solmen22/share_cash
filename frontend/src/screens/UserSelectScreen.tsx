import { useEffect, useState } from 'react'
import type { DevUser } from '../types'
import { ApiError, fetchUsers } from '../api/client'
import { devLogin } from '../api/auth'
import { ScreenHeader } from '../components/ScreenHeader'
import { formatAccount, yen } from '../format'
import './UserSelectScreen.css'

type Props = {
  onLoggedIn: () => void
  onBack: () => void
}

type Result = { key: number; users?: DevUser[]; error?: string }

// 検証用の簡易ログインの画面。DB にいるユーザーを選ぶと、パスワードを入れずにそのユーザーとしてログインする。
// ログインの後は、ログイン画面からログインした場合と同じ扱いになる
export function UserSelectScreen({ onLoggedIn, onBack }: Props) {
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    let ignore = false
    fetchUsers()
      .then((users) => {
        if (!ignore) setResult({ key: reloadCount, users })
      })
      .catch((error: unknown) => {
        if (!ignore) {
          setResult({ key: reloadCount, error: error instanceof ApiError ? error.message : 'ユーザーを読み込めませんでした' })
        }
      })
    return () => {
      ignore = true
    }
  }, [reloadCount])

  const [loggingIn, setLoggingIn] = useState(false)
  const [loginError, setLoginError] = useState('')
  const loading = result?.key !== reloadCount

  const select = async (user: DevUser) => {
    if (loggingIn) return
    setLoggingIn(true)
    setLoginError('')
    try {
      await devLogin(user.id)
      onLoggedIn()
    } catch (error) {
      setLoginError(error instanceof ApiError ? error.message : 'ログインできませんでした')
      setLoggingIn(false)
    }
  }

  return (
    <main className="user-select">
      <ScreenHeader title="ユーザーを選んでログイン" onBack={onBack} />
      <p className="user-select-description">
        検証用の画面です。選んだユーザーとして、パスワードを入れずにログインします。ログインの状態は同じブラウザのタブで共通のため、別のユーザーで同時に確かめる場合は、別のブラウザかシークレットウィンドウを使ってください。
      </p>
      {loginError && (
        <p className="user-select-error" role="alert">
          {loginError}
        </p>
      )}

      {loading ? (
        <p className="user-select-note">読み込み中…</p>
      ) : result?.error ? (
        <div className="user-select-note">
          <p role="alert">{result.error}</p>
          <button type="button" className="secondary-button" onClick={() => setReloadCount((n) => n + 1)}>
            もう一度読み込む
          </button>
        </div>
      ) : (
        <ul className="user-select-list" aria-label="ユーザー">
          {result?.users?.map((user) => (
            <li key={user.id}>
              <button type="button" className="user-select-item" disabled={loggingIn} onClick={() => select(user)}>
                <img className="user-select-icon" src={user.iconUrl} alt="" />
                <span className="user-select-text">
                  <span className="user-select-name">
                    {user.name}
                    <small>さん</small>
                  </span>
                  {user.accounts.length === 0 ? (
                    <span className="user-select-account">口座なし</span>
                  ) : (
                    user.accounts.map((a) => (
                      <span key={a.accountNumber} className="user-select-account">
                        {formatAccount(a)}　{yen.format(a.balance)}円
                      </span>
                    ))
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
