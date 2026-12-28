import { describe, expect, it } from 'vitest'
import { describeChange } from './audit-labels.ts'

describe('describeChange', () => {
  it('FR-ADM-12: names drop times and tracking codes, and shows what a delete removed', () => {
    const times = { opensAt: '2030-01-01T02:00:00.000Z' }

    expect(describeChange({ before: null, after: { colorwayId: 'x', ...times } })).toEqual([
      expect.stringMatching(/^Mở bán lúc: /),
    ])
    expect(describeChange({ before: times, after: null })).toEqual([
      expect.stringMatching(/^Mở bán lúc: /),
    ])
    expect(
      describeChange({ before: { trackingCode: 'A1' }, after: { trackingCode: 'A2' } }),
    ).toEqual(['Mã vận đơn: A1 → A2'])
  })
})
