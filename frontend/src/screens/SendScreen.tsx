import './SendScreen.css'

type Props = {
  onBack: () => void
}

export function SendScreen({ onBack }: Props) {
  return (
    <main className="send">
      <button type="button" className="send-back-button" onClick={onBack}>
        ← 戻る
      </button>
      <h1 className="send-title">送る</h1>
      <p className="send-description">宛先を選ぶ画面です。</p>
    </main>
  )
}
