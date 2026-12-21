import chevronRight from '../assets/icons/chevron-right.png'
import './ScreenHeader.css'

type Props = {
  title: string
  onBack?: () => void
}

// 見た目は送金先一覧（SendScreen）のヘッダーに合わせている
export function ScreenHeader({ title, onBack }: Props) {
  return (
    <header className="screen-header">
      {onBack && (
        <button type="button" className="screen-header-back" onClick={onBack}>
          <img src={chevronRight} alt="" />
          戻る
        </button>
      )}
      <h1 className="screen-header-title">{title}</h1>
    </header>
  )
}
