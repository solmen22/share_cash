import './StatusScreen.css'

type Props = {
  message: string
  // 指定すると「もう一度読み込む」ボタンを表示する
  onRetry?: () => void
}

// 読み込み中や読み込みの失敗を表示する画面
export function StatusScreen({ message, onRetry }: Props) {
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
    </main>
  )
}
