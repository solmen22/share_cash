import { request } from './client'

// ログイン。成功すると API サーバーがログインの Cookie を返し、以降の通信にブラウザが自動で付ける
export function login(loginId: string, password: string): Promise<void> {
  return request<void>('/login', { method: 'POST', body: JSON.stringify({ loginId, password }) })
}

// 検証用の簡易ログイン。パスワードを入れずに、選んだユーザーとしてログインする
export function devLogin(userId: string): Promise<void> {
  return request<void>('/dev/login', { method: 'POST', body: JSON.stringify({ userId }) })
}

export function logout(): Promise<void> {
  return request<void>('/logout', { method: 'POST' })
}
