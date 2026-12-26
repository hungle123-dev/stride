import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { parseInput } from '../../../src/shared/http/validate.ts'
import { AppError } from '../../../src/shared/infra/app-error.ts'

describe('parseInput', () => {
  it('INF-03: explains a rule without its own message in Vietnamese', () => {
    const schema = z.strictObject({ name: z.string().max(3), id: z.uuid() })

    const error = (() => {
      try {
        parseInput(schema, { name: 'quá dài', id: 'x' })
      } catch (caught) {
        return caught
      }
    })()

    expect(error).toBeInstanceOf(AppError)
    const messages = JSON.stringify((error as AppError).errors)
    expect(messages).not.toMatch(/Too big|Invalid|expected/)
  })
})
