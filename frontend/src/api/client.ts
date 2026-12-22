import type { Me, Recipient } from '../types'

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
  if (status === 422) return new ApiError('入力内容が正しくありません', status)
  // 開発中は、API サーバーが止まっていると Vite の転送が 500 番台を返す
  if (status >= 500) {
    return new ApiError('サーバーに接続できないか、サーバーでエラーが発生しました。時間をおいてもう一度お試しください', status)
  }
  return new ApiError('エラーが発生しました。時間をおいてもう一度お試しください', status)
}

// /api 以下を呼び出す。開発中は Vite が API サーバー（http://localhost:8000）に転送する
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError('サーバーに接続できませんでした', 0)
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) throw errorFrom(response.status, body)
  return body as T
}

export function fetchMe(): Promise<Me> {
  return request<Me>('/me')
}

export function fetchRecipients(): Promise<Recipient[]> {
  return request<Recipient[]>('/recipients')
}
