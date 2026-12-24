import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, fetchUsers } from '../api/client'
import { login } from '../api/auth'
import { BrandHeader } from '../components/ScreenHeader'
import './LoginScreen.css'

type Props = {
  onLoggedIn: () => void
  // 検証用の簡易ログインの画面を開く
  onDevLogin: () => void
}

export function LoginScreen({ onLoggedIn, onDevLogin }: Props) {
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // 簡易ログインが有効なときだけ入口を出す。無効な場合、ユーザーの一覧の API は 404 を返す
  const [devLoginAvailable, setDevLoginAvailable] = useState(false)

  useEffect(() => {
    let ignore = false
    fetchUsers()
      .then(() => {
        if (!ignore) setDevLoginAvailable(true)
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      await login(loginId.trim(), password)
      onLoggedIn()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ログインできませんでした')
      setSubmitting(false)
    }
  }

  return (
    <main className="login">
      <BrandHeader />

      <form className="login-form" onSubmit={handleSubmit}>
        <h1>ログイン</h1>
        <div className="login-field">
          <label htmlFor="login-id">ログイン ID</label>
          <input
            id="login-id"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={loginId}
            onChange={(e) => setLoginId(e.target.value)}
          />
        </div>
        <div className="login-field">
          <label htmlFor="login-password">パスワード</label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <p className="login-error" role="alert">
          {error}
        </p>
        <button
          type="submit"
          className="primary-button"
          disabled={submitting || loginId.trim() === '' || password === ''}
        >
          {submitting ? 'ログイン中…' : 'ログイン'}
        </button>
      </form>

      {devLoginAvailable && (
        <section className="login-dev">
          <p>検証用：パスワードを入れずに、ユーザーを選んでログインできます。</p>
          <button type="button" className="secondary-button" onClick={onDevLogin}>
            ユーザーを選んでログイン（検証用）
          </button>
        </section>
      )}
    </main>
  )
}
