import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeStore } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => vi.restoreAllMocks())

describe('info pages', () => {
  it('UI-31: the footer opens every support page', async () => {
    fakeStore({ signedIn: false })
    renderApp('/gio-hang')
    const user = userEvent.setup()
    const support = async () => within(await screen.findByRole('navigation', { name: 'Hỗ trợ' }))

    for (const name of ['Giao hàng và thanh toán', 'Đổi trả', 'Bảo mật thông tin', 'Liên hệ']) {
      await user.click((await support()).getByRole('link', { name }))
      const heading = await screen.findByRole('heading', { level: 1, name })
      expect(heading).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: 'hotro@stride.huzgle.me' })).toHaveAttribute(
      'href',
      'mailto:hotro@stride.huzgle.me',
    )
  })
})
