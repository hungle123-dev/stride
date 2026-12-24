import { describe, expect, it } from 'vitest'
import { registerSchema } from '../../../src/modules/account/http/auth.schema.ts'
import { isCommonPassword } from '../../../src/modules/account/models/common-passwords.ts'
import { parseInput } from '../../../src/shared/http/validate.ts'
import { AppError } from '../../../src/shared/infra/app-error.ts'

const valid = { email: ' an@example.com ', password: 'Chay-bo-moi-sang-7', fullName: ' Nguyễn An ' }

function errorPaths(body: Record<string, unknown>): string[] {
  try {
    parseInput(registerSchema, body)
  } catch (error) {
    if (error instanceof AppError) return (error.errors as { path: string }[]).map((e) => e.path)
  }
  return []
}

describe('register schema', () => {
  it('FR-AUTH-01: trims the email and the name', () => {
    expect(parseInput(registerSchema, valid)).toEqual({
      email: 'an@example.com',
      password: 'Chay-bo-moi-sang-7',
      fullName: 'Nguyễn An',
    })
  })

  it('FR-AUTH-07: TC-SEC-03 rejects a role field', () => {
    expect(errorPaths({ ...valid, role: 'ADMIN' })).toEqual(['role'])
  })

  it.each([
    ['short', 'Ab1-xyz'],
    ['too long', 'a'.repeat(73)],
    ['common', 'Password1'],
    ['common', 'iloveyou'],
  ])('FR-AUTH-01: rejects a %s password', (_kind, password) => {
    expect(errorPaths({ ...valid, password })).toEqual(['password'])
  })

  it('FR-AUTH-01: rejects a malformed email and an empty name', () => {
    expect(errorPaths({ ...valid, email: 'khong-phai-email' })).toEqual(['email'])
    expect(errorPaths({ ...valid, fullName: '   ' })).toEqual(['fullName'])
  })
})

describe('isCommonPassword', () => {
  it('FR-AUTH-01: ignores case', () => {
    expect(isCommonPassword('PASSWORD')).toBe(true)
    expect(isCommonPassword('Chay-bo-moi-sang-7')).toBe(false)
  })
})
