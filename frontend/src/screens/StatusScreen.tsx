import './StatusScreen.css'

type Props = {
  message: string
  // 指定すると「もう一度読み込む」ボタンを表示する
  onRetry?: () => void
  // 指定すると「ユーザーを選び直す」ボタンを表示する（検証用）
  onChangeUser?: () => void
}

// 読み込み中や読み込みの失敗を表示する画面
export function StatusScreen({ message, onRetry, onChangeUser }: Props) {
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
      {onChangeUser && (
        <button type="button" className="status-link-button" onClick={onChangeUser}>
          ユーザーを選び直す
        </button>
      )}
    </main>
  )
}
