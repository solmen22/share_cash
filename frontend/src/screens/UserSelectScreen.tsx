import { useEffect, useState } from 'react'
import type { DevUser } from '../types'
import { ApiError, fetchUsers } from '../api/client'
import { formatAccount, yen } from '../format'
import './UserSelectScreen.css'

type Props = {
  onSelect: (user: DevUser) => void
}

type Result = { key: number; users?: DevUser[]; error?: string }

// 検証用のユーザー選択画面。DB にいるユーザーから、操作するユーザーを選ぶ。アプリとしてのログイン機能ではない
export function UserSelectScreen({ onSelect }: Props) {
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

  const loading = result?.key !== reloadCount

  return (
    <main className="user-select">
      <header className="user-select-header">
        <h1>ユーザーを選択</h1>
        <p>
          検証用の画面です。選んだユーザーとして操作します。選択はタブごとに保存されるため、タブごとに別のユーザーを選べます。
        </p>
      </header>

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
              <button type="button" className="user-select-item" onClick={() => onSelect(user)}>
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
