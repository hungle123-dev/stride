import { describe, expect, it } from 'vitest'
import { vietnamDayRange } from '../../../src/shared/models/vietnam-day.ts'

describe('vietnamDayRange', () => {
  it('FR-ADM-05: covers whole days in Vietnam time, including the last day', () => {
    expect(vietnamDayRange('2026-12-01', '2026-12-02')).toEqual({
      gte: new Date('2026-11-30T17:00:00.000Z'),
      lt: new Date('2026-12-02T17:00:00.000Z'),
    })
  })

  it('FR-ADM-05: leaves out a side that is not given', () => {
    expect(vietnamDayRange(undefined, '2026-12-31')).toEqual({
      lt: new Date('2026-12-31T17:00:00.000Z'),
    })
    expect(vietnamDayRange()).toEqual({})
  })
})
