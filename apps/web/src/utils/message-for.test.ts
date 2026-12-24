import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api-client.ts'
import { messageFor } from './message-for.ts'

const apiError = (code: string, errors: Record<string, unknown>[] = []) =>
  new ApiError(409, code, 'Xung đột', undefined, { details: errors })

describe('messageFor', () => {
  it('REF-06: picks the message of the error code, as text or built from the error', () => {
    const messages = {
      CART_FULL: 'Giỏ đã đầy.',
      INSUFFICIENT_STOCK: (e: ApiError) => `Còn ${String(e.details[0]?.['maxQuantity'])}.`,
    }

    expect(messageFor(apiError('CART_FULL'), messages, 'Lỗi.')).toBe('Giỏ đã đầy.')
    expect(messageFor(apiError('INSUFFICIENT_STOCK', [{ maxQuantity: 2 }]), messages, '')).toBe(
      'Còn 2.',
    )
  })

  it('REF-06: shows the title and code for codes without a message', () => {
    expect(messageFor(apiError('VERSION_CONFLICT'), {}, 'Lỗi.')).toBe(
      'Xung đột (VERSION_CONFLICT).',
    )
  })

  it('REF-06: uses the fallback when the error does not come from the API', () => {
    expect(messageFor(new TypeError('boom'), {}, 'Không lưu được.')).toBe('Không lưu được.')
  })
})
