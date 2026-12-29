import { describe, expect, it } from 'vitest'
import { csvLine } from '../../../src/modules/dashboard/models/csv.ts'

describe('csvLine', () => {
  it('FR-ADM-10: a formula hidden behind a semicolon or comma stays text', () => {
    expect(csvLine(['Nguyen;=1+1', 'a, @b'])).toBe(`"Nguyen;'=1+1";"a, '@b"\r\n`)
  })
})
