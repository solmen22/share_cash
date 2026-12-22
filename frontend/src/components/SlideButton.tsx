import { useRef, useState, type PointerEvent } from 'react'
import arrowRight from '../assets/icons/arrow-right.png'
import './SlideButton.css'

// つまみをこの割合まで動かして指を離すと実行する。届かなければ元の位置に戻る
const COMPLETE_RATIO = 0.9
// 指やマウスで触れてからこの時間内に起きたクリックは、タップによるものとして無視する（ミリ秒）
const IGNORE_CLICK_MS = 1000

type Props = {
  label: string
  disabled?: boolean
  onComplete: () => void
}

// 誤って押しても実行されないよう、つまみを右端まで動かしたときだけ実行するボタン
export function SlideButton({ label, disabled = false, onComplete }: Props) {
  const trackRef = useRef<HTMLDivElement>(null)
  // つまみを動かし始めた位置と、動かせる距離。動かしていない間は null
  const dragRef = useRef<{ startX: number; max: number } | null>(null)
  // 最後に指やマウスで触れた時刻
  const lastPointerAtRef = useRef(-Infinity)
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)

  function getOffset(event: PointerEvent, drag: { startX: number; max: number }) {
    return Math.min(Math.max(event.clientX - drag.startX, 0), drag.max)
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    lastPointerAtRef.current = performance.now()
    if (!trackRef.current || !event.isPrimary || event.button !== 0) return
    const thumb = event.currentTarget
    // つまみの左の余白と同じだけ、右端にも余白を残す
    const max = trackRef.current.clientWidth - thumb.offsetWidth - thumb.offsetLeft * 2
    dragRef.current = { startX: event.clientX, max }
    // 指がつまみから外れても動きを受け取り続ける
    thumb.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function handlePointerMove(event: PointerEvent) {
    if (dragRef.current && event.isPrimary) setOffset(getOffset(event, dragRef.current))
  }

  function reset() {
    dragRef.current = null
    setDragging(false)
    setOffset(0)
  }

  function handlePointerUp(event: PointerEvent) {
    lastPointerAtRef.current = performance.now()
    const drag = dragRef.current
    if (!drag || !event.isPrimary) return
    const completed = drag.max > 0 && getOffset(event, drag) >= drag.max * COMPLETE_RATIO
    reset()
    if (completed) onComplete()
  }

  return (
    <div
      className={`slide-button ${dragging ? 'is-dragging' : ''} ${disabled ? 'is-disabled' : ''}`}
      ref={trackRef}
    >
      <span className="slide-button-label" aria-hidden="true">
        {label}
      </span>
      {/* つまみが通った部分を濃い色で埋める */}
      <span
        className="slide-button-fill"
        style={{ width: `calc(var(--slide-thumb-size) + ${offset}px)` }}
      />
      <button
        type="button"
        className="slide-button-thumb"
        aria-label={label}
        disabled={disabled}
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={reset}
        onClick={(event) => {
          // スライドできないキーボードや読み上げの操作では、決定の操作で実行する。
          // detail はタップやマウスのクリックで通常 1 以上になるが、それだけに頼らず、
          // 直前に指やマウスで触れていた場合も実行しない
          const touched = performance.now() - lastPointerAtRef.current < IGNORE_CLICK_MS
          if (event.detail === 0 && !touched) onComplete()
        }}
      >
        <img src={arrowRight} alt="" draggable={false} />
      </button>
    </div>
  )
}
