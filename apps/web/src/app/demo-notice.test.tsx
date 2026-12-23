import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CATEGORY_TREE, fakeApi, SPORTS } from '../test/fake-api.ts'
import { renderApp } from '../test/render.tsx'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('DemoNotice', () => {
  it('WEB-26: tells shoppers on every page that this is a demo store', async () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })
    renderApp('/gio-hang')

    expect(await screen.findByRole('complementary', { name: 'Bản demo' })).toHaveTextContent(
      'Bản demo: không giao hàng, thanh toán là giao dịch thử.',
    )
  })
})
