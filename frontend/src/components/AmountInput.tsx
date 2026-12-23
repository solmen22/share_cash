import { useState, type ClipboardEvent, type KeyboardEvent } from 'react'

const AMOUNT_MAX_DIGITS = 9
const yen = new Intl.NumberFormat('ja-JP')

type Props = {
  id: string
  // 数字だけの文字列。未入力は空文字
  digits: string
  onChange: (digits: string) => void
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

// 全角数字を半角にし、数字以外と先頭の0を取り除く
function toDigits(value: string): string {
  return value
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[^0-9]/g, '')
    .replace(/^0+/, '')
    .slice(0, AMOUNT_MAX_DIGITS)
}

// 数字だけを入力できる金額欄
export function AmountInput({ id, digits, onChange, ...ariaProps }: Props) {
  // 日本語入力の変換が始まるとページ側では止められない。
  // そのためPCでは読み取り専用にして日本語入力を起動させず、キー操作を直接処理する
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches
  // タッチ端末で変換中の文字を書き換えると二重に入力されるため、確定するまでそのまま表示する
  const [composingText, setComposingText] = useState<string | null>(null)

  // 選択範囲があれば置き換える。読み取り専用の欄にはカーソルが出ないため、なければ末尾を編集する
  function edit(input: HTMLInputElement, text: string, deleteLast = false) {
    const { value } = input
    const start = input.selectionStart ?? value.length
    const end = input.selectionEnd ?? value.length
    const next = start !== end
      ? value.slice(0, start) + text + value.slice(end)
      : (deleteLast ? digits.slice(0, -1) : digits) + text
    // 金額が変わらない場合も選択を外し、次の数字で置き換わらないようにする
    input.setSelectionRange(value.length, value.length)
    onChange(toDigits(next))
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (/^[0-9０-９]$/.test(event.key)) {
      event.preventDefault()
      edit(event.currentTarget, event.key)
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault()
      edit(event.currentTarget, '', event.key === 'Backspace')
    } else if (event.key.length === 1) {
      event.preventDefault()
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault()
    edit(event.currentTarget, event.clipboardData.getData('text'))
  }

  return (
    <input
      {...ariaProps}
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      readOnly={!isTouchDevice}
      value={composingText ?? (digits === '' ? '' : yen.format(Number(digits)))}
      onKeyDown={isTouchDevice ? undefined : handleKeyDown}
      onPaste={isTouchDevice ? undefined : handlePaste}
      onCompositionStart={(e) => setComposingText(e.currentTarget.value)}
      onCompositionEnd={(e) => {
        setComposingText(null)
        onChange(toDigits(e.currentTarget.value))
      }}
      onChange={(e) => {
        if (e.nativeEvent instanceof InputEvent && e.nativeEvent.isComposing) {
          setComposingText(e.target.value)
          return
        }
        setComposingText(null)
        onChange(toDigits(e.target.value))
      }}
    />
  )
}
