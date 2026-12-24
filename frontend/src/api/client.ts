import type { DevUser, Me, Recipient } from '../types'

export class ApiError extends Error {
  readonly status: number
  // API が返した失敗の種類（INSUFFICIENT_BALANCE など）。通信できなかった場合は undefined
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

type ErrorBody = { detail?: unknown }

function errorFrom(status: number, body: ErrorBody | null): ApiError {
  const detail = body?.detail
  if (detail && typeof detail === 'object' && !Array.isArray(detail) && 'message' in detail) {
    const { message, code } = detail as { message: string; code?: string }
    return new ApiError(message, status, code)
  }
  // FastAPI の HTTPException は detail に文言だけを入れて返す（例：ユーザーが見つかりません）
  if (typeof detail === 'string' && status < 500) return new ApiError(detail, status)
  if (status === 422) return new ApiError('入力内容が正しくありません', status)
  // 開発中は、API サーバーが止まっていると Vite の転送が 500 番台を返す
  if (status >= 500) {
    return new ApiError('サーバーに接続できないか、サーバーでエラーが発生しました。時間をおいてもう一度お試しください', status)
  }
  return new ApiError('エラーが発生しました。時間をおいてもう一度お試しください', status)
}

// ログインしていない、またはログアウトなどでセッションが消えたことを API が返したときの処理。App が登録する
let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

// /api 以下を呼び出す。開発中は Vite が API サーバー（http://localhost:8000）に転送する。
// 画面と API が同じアドレスに見えるため、ログインの Cookie はブラウザが自動で付けて送る
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...init?.headers,
      },
    })
  } catch {
    throw new ApiError('サーバーに接続できませんでした', 0)
  }

  // 成功時に本文を返さない API（ログインなど）は null になる
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    // ログイン ID やパスワードの誤りはログイン画面で表示するため、ログイン画面へ移る処理の対象にしない
    if (response.status === 401 && path !== '/login') unauthorizedHandler?.()
    throw errorFrom(response.status, body)
  }
  return body as T
}

export function fetchMe(): Promise<Me> {
  return request<Me>('/me')
}

export function fetchRecipients(): Promise<Recipient[]> {
  return request<Recipient[]>('/recipients')
}

// 検証用の簡易ログインの画面に出す全ユーザー。簡易ログインが無効な場合は 404 を返す
export function fetchUsers(): Promise<DevUser[]> {
  return request<DevUser[]>('/users')
}
