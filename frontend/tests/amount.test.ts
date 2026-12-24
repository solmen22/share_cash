import { expect, test } from 'vitest'
import { toDigits } from '../src/amount'

test('文字があっても数字だけを残す', () => {
  const result = toDigits('1,200円')

  expect(result).toBe('1200')
})

test('9桁以下', () => {
  const result_2 = toDigits('1234567890')

  expect(result_2).toBe('123456789')
})

test('全角半角', () => {
  const result_3 = toDigits('１２３４')

  expect(result_3).toBe('1234')
})
