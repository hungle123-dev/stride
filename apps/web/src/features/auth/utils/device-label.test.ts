import { describe, expect, it } from 'vitest'
import { deviceLabel } from './device-label.ts'

describe('deviceLabel', () => {
  it.each([
    [
      'Mozilla/5.0 (Windows NT 10.0) AppleWebKit Chrome/131 Safari/537 Edg/131',
      'Edge trên Windows',
    ],
    [
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit Chrome/131 Mobile Safari/537',
      'Chrome trên Android',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18 like Mac OS X) Version/18 Safari/604',
      'Safari trên iPhone',
    ],
    ['curl/8.0', 'Thiết bị không rõ'],
    [null, 'Thiết bị không rõ'],
  ])('FR-AUTH-10: names %s', (userAgent, label) => {
    expect(deviceLabel(userAgent)).toBe(label)
  })
})
