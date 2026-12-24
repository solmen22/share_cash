import { useState } from 'react'

// クリップボードにコピーする。http で開いた場合（スマホから --host で開いた場合など）は
// navigator.clipboard が使えないため、入力欄を一時的に作ってコピーする
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    document.body.appendChild(area)
    area.select()
    const copied = document.execCommand('copy')
    area.remove()
    return copied
  }
}

type Props = {
  url: string
  className?: string
}

export function CopyLinkButton({ url, className = 'primary-button' }: Props) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)

  return (
    <button
      type="button"
      className={className}
      onClick={() => void copyText(url).then((ok) => setResult(ok ? 'copied' : 'failed'))}
    >
      {result === 'copied' ? 'コピーしました' : result === 'failed' ? 'コピーできませんでした' : 'リンクをコピー'}
    </button>
  )
}
