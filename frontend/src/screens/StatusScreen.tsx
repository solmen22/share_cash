import './StatusScreen.css'

type Props = {
  message: string
  // 指定すると「もう一度読み込む」ボタンを表示する
  onRetry?: () => void
  // 指定すると「ログアウト」ボタンを表示する
  onLogout?: () => void
}

// 読み込み中や読み込みの失敗を表示する画面
export function StatusScreen({ message, onRetry, onLogout }: Props) {
  return (
    <main className="status">
      <p className="status-message" role={onRetry ? 'alert' : 'status'}>
        {message}
      </p>
      {onRetry && (
        <button type="button" className="secondary-button" onClick={onRetry}>
          もう一度読み込む
        </button>
      )}
      {onLogout && (
        <button type="button" className="status-link-button" onClick={onLogout}>
          ログアウト
        </button>
      )}
    </main>
  )
}
