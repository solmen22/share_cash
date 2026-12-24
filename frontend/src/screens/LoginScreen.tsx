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
  // true の間は、入力したパスワードを伏せ字にせずに表示する
  const [showPassword, setShowPassword] = useState(false)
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
    // 送信した後の画面にパスワードを出したままにしない
    setShowPassword(false)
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
          <div className="login-password">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="login-password-toggle"
              aria-label="パスワードを表示"
              aria-pressed={showPassword}
              // 押しても入力欄の選択を外さず、スマホのキーボードを閉じないようにする
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setShowPassword((shown) => !shown)}
            >
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
                {showPassword && <path d="M4 20 20 4" />}
              </svg>
            </button>
          </div>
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
