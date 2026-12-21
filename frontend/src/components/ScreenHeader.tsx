import chevronRight from '../assets/icons/chevron-right.png'
import './ScreenHeader.css'

type Props = {
  title: string
  onBack?: () => void
}

export function ScreenHeader({ title, onBack }: Props) {
  return (
    <header className="screen-header">
      {onBack && (
        <button type="button" className="screen-header-back" onClick={onBack} aria-label="戻る">
          <img src={chevronRight} alt="" />
        </button>
      )}
      <h1 className="screen-header-title">{title}</h1>
    </header>
  )
}
