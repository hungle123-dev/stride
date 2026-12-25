import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { problem } from '@/testing/mocks/fake-http.ts'
import { fakeStore } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const main = () => within(screen.getByRole('main'))
const accepted = () => new Response(null, { status: 202 })
const noContent = () => new Response(null, { status: 204 })

describe('forgotten password', () => {
  it.each(['/dat-lai-mat-khau', '/xac-minh-email'])(
    'FR-AUTH-11: shows recovery instead of a form for %s without a token',
    async (path) => {
      const store = fakeStore({ signedIn: false })
      renderApp(path)
      expect(await main().findByRole('alert')).toHaveTextContent('Liên kết không còn hiệu lực')
      expect(main().queryByRole('button')).not.toBeInTheDocument()
      expect(store.writes()).toEqual([])
    },
  )

  it('FR-AUTH-11: asks for a link from the sign-in page', async () => {
    const store = fakeStore({ signedIn: false, override: accepted })
    renderApp('/dang-nhap')
    const user = userEvent.setup()

    await user.click(await main().findByRole('link', { name: 'Quên mật khẩu?' }))
    await main().findByRole('heading', { name: 'Quên mật khẩu' })
    await user.type(main().getByLabelText('Email'), 'an@example.com')
    await user.click(main().getByRole('button', { name: 'Gửi liên kết đặt lại mật khẩu' }))

    expect(await main().findByRole('status')).toHaveTextContent('Nếu email này có tài khoản')
    expect(
      main().queryByRole('button', { name: /Gửi liên kết|Đặt mật khẩu mới/ }),
    ).not.toBeInTheDocument()
    expect(store.writes()).toEqual([
      { method: 'POST', path: '/auth/forgot-password', body: { email: 'an@example.com' } },
    ])
  })

  it('FR-AUTH-11: sets a new password with the token after #', async () => {
    const store = fakeStore({ signedIn: false, override: noContent })
    renderApp('/dat-lai-mat-khau#ma-bi-mat')
    const user = userEvent.setup()

    await user.type(await main().findByLabelText('Mật khẩu mới'), 'mat-khau-moi')
    await user.click(main().getByRole('button', { name: 'Đặt mật khẩu mới' }))

    expect(await main().findByRole('status')).toHaveTextContent('Đã đổi mật khẩu')
    expect(
      main().queryByRole('button', { name: /Gửi liên kết|Đặt mật khẩu mới/ }),
    ).not.toBeInTheDocument()
    expect(store.writes()).toEqual([
      {
        method: 'POST',
        path: '/auth/reset-password',
        body: { token: 'ma-bi-mat', newPassword: 'mat-khau-moi' },
      },
    ])
  })

  it('FR-AUTH-11: says when the link no longer works', async () => {
    fakeStore({
      signedIn: false,
      override: () => problem(400, 'VALIDATION_ERROR'),
    })
    renderApp('/dat-lai-mat-khau#cu')
    const user = userEvent.setup()

    await user.type(await main().findByLabelText('Mật khẩu mới'), 'mat-khau-moi')
    await user.click(main().getByRole('button', { name: 'Đặt mật khẩu mới' }))

    expect(await main().findByRole('alert')).toBeInTheDocument()
  })
})

describe('email verification', () => {
  it('FR-AUTH-12: verifies with the token after # only when asked', async () => {
    const store = fakeStore({
      signedIn: false,
      override: ({ path }) => (path === '/auth/verify-email' ? noContent() : undefined),
    })
    renderApp('/xac-minh-email#ma-bi-mat')
    const user = userEvent.setup()

    const button = await main().findByRole('button', { name: 'Xác minh' })
    expect(store.writes()).toEqual([])
    await user.click(button)

    expect(await main().findByRole('status')).toHaveTextContent('Email đã được xác minh')
    expect(main().queryByRole('button', { name: 'Xác minh' })).not.toBeInTheDocument()
    expect(store.writes()).toContainEqual({
      method: 'POST',
      path: '/auth/verify-email',
      body: { token: 'ma-bi-mat' },
    })
  })
})
