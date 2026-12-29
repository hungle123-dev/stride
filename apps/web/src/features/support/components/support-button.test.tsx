import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeStore } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => vi.restoreAllMocks())

describe('SupportButton', () => {
  it('UI-31: the footer opens the delivery and returns panel', async () => {
    fakeStore({ signedIn: false })
    renderApp('/gio-hang')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Giao hàng và trả hàng' }))
    const panel = within(screen.getByRole('dialog', { name: 'Giao hàng và trả hàng' }))

    expect(panel.getByRole('heading', { name: 'Trả hàng' })).toBeInTheDocument()
    expect(panel.getByRole('link', { name: 'hotro@stride.huzgle.me' })).toHaveAttribute(
      'href',
      'mailto:hotro@stride.huzgle.me',
    )
    await user.click(panel.getByRole('button', { name: 'Đóng' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
