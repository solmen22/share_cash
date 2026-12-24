import './ScreenHeader.css'

type Props = {
  title: string
  onBack?: () => void
}

export function BrandHeader() {
  return (
    <header className="brand-header">
      <svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32" fill="none"
        stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 11h23l-6-6M28 21H5l6 6" />
      </svg>
      Share Cash
    </header>
  )
}

export function ScreenHeader({ title, onBack }: Props) {
  return (
    <header className="screen-header">
      {onBack && (
        <button type="button" className="screen-header-back" onClick={onBack}>
          <span className="chevron" aria-hidden="true" />
          戻る
        </button>
      )}
      <h1 className="screen-header-title">{title}</h1>
    </header>
  )
}
