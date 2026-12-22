export type SendMoneyRequest = {
  recipientId: string
  amount: number
  message: string
  // サーバーができるまでの仮の引数。サーバーができたら残高はサーバー側で確認する
  balance: number
}

export type SendMoneyResult = {
  newBalance: number
  // 送金が完了した日時（ISO 8601 形式）
  completedAt: string
}

export class TransferError extends Error {}

// 送金処理。今は画面の中だけで残高を計算する仮の処理で、サーバーができたらここを通信処理に書き換える
export async function sendMoney(request: SendMoneyRequest): Promise<SendMoneyResult> {
  await new Promise((resolve) => setTimeout(resolve, 500))

  if (!Number.isInteger(request.amount) || request.amount <= 0) {
    throw new TransferError('送金額が正しくありません')
  }
  if (request.amount > request.balance) {
    throw new TransferError('残高を超える金額は送金できません')
  }
  return {
    newBalance: request.balance - request.amount,
    completedAt: new Date().toISOString(),
  }
}
