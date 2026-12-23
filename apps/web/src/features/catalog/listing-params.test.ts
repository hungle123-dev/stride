import { describe, expect, it } from 'vitest'
import { withParam } from '../../shared/url-params.ts'
import { apiQuery, facetQuery, selectedValues, toggleValue } from './listing-params.ts'

const params = (query: string) => new URLSearchParams(query)

describe('listing params', () => {
  it('FR-CAT-03: reads comma separated and repeated values', () => {
    expect(selectedValues(params('color=BLACK,WHITE&color=RED'), 'color')).toEqual([
      'BLACK',
      'WHITE',
      'RED',
    ])
  })

  it('WEB-02: toggles a value and goes back to page 1', () => {
    expect(toggleValue(params('color=BLACK&page=3'), 'color', 'WHITE').toString()).toBe(
      'color=BLACK%2CWHITE',
    )
    expect(toggleValue(params('color=BLACK,WHITE'), 'color', 'BLACK').toString()).toBe(
      'color=WHITE',
    )
    expect(toggleValue(params('color=BLACK'), 'color', 'BLACK').toString()).toBe('')
  })

  it('WEB-02: keeps the page when only the page changes', () => {
    expect(withParam(params('sort=newest'), 'page', '2').toString()).toBe('sort=newest&page=2')
    expect(withParam(params('sort=newest&page=2'), 'sort', '').toString()).toBe('')
  })

  it('WEB-02: sends only parameters the API knows', () => {
    expect(apiQuery(params('gender=MEN&utm_source=x&page=2&sort=newest'))).toBe(
      'gender=MEN&sort=newest&page=2',
    )
    expect(facetQuery(params('gender=MEN&page=2&sort=newest'))).toBe('gender=MEN')
  })
})
