// 検証用のユーザー切り替え。選んだユーザーの id をタブごとに保存する（sessionStorage）。
// タブごとに別のユーザーを選べるため、送金する側と受け取る側を1台のパソコンで同時に確かめられる。
// アプリとしてのログイン機能ではない

const STORAGE_KEY = 'share_cash.devUserId'

export function loadDevUserId(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function saveDevUserId(userId: string | null): void {
  try {
    if (userId) sessionStorage.setItem(STORAGE_KEY, userId)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // 保存できない環境では、再読み込みするとユーザー選択画面に戻る
  }
}
