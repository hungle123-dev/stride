import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { json } from '@/testing/mocks/fake-http.ts'
import { fakeStore, sampleAddress, SIGNED_IN_USER } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const main = () => within(screen.getByRole('main'))

describe('AccountPage', () => {
  it('FR-AUTH-16: staff turn on the second step and get recovery codes once', async () => {
    const store = fakeStore({
      user: { ...SIGNED_IN_USER, role: 'ADMIN' },
      override: ({ method, path }) => {
        if (path === '/me/two-factor' && method === 'GET')
          return json({ enabled: false, recoveryCodesLeft: 0 })
        if (path === '/me/two-factor')
          return json({ secret: 'JBSWY3DP', otpauthUrl: 'otpauth://x' })
        if (path === '/me/two-factor/confirmation') return json({ recoveryCodes: ['AAAAA-BBBBB'] })
        return undefined
      },
    })
    renderApp('/tai-khoan')
    const user = userEvent.setup()

    await user.click(await main().findByText('Xác thực hai lớp'))
    await user.type(await main().findByLabelText('Mật khẩu'), 'mat-khau')
    await user.click(main().getByRole('button', { name: 'Bật xác thực hai lớp' }))
    expect(await main().findByText('JBSWY3DP')).toBeInTheDocument()
    await user.type(main().getByLabelText('Mã 6 số trong ứng dụng'), '123456')
    await user.click(main().getByRole('button', { name: 'Xác nhận' }))

    expect(await main().findByText('AAAAA-BBBBB')).toBeInTheDocument()
    expect(store.writes().map((write) => write.path)).toEqual([
      '/me/two-factor',
      '/me/two-factor/confirmation',
    ])
  })

  it('FR-AUTH-08: renames the shopper from the profile block', async () => {
    const store = fakeStore({
      addresses: [sampleAddress(1, { isDefault: true })],
      override: ({ method, path }) =>
        method === 'PATCH' && path === '/me'
          ? json({ ...SIGNED_IN_USER, fullName: 'Lê Minh' })
          : undefined,
    })
    renderApp('/tai-khoan')
    const user = userEvent.setup()

    expect(await main().findByRole('heading', { name: 'Chào Nguyễn An' })).toBeInTheDocument()
    expect(await main().findByText(/Người nhận 1/)).toBeInTheDocument()
    expect(await main().findByText('Chưa có đơn hàng.')).toBeInTheDocument()

    await user.click(main().getByRole('button', { name: 'Sửa' }))
    await user.clear(main().getByLabelText('Họ tên'))
    await user.type(main().getByLabelText('Họ tên'), 'Lê Minh')
    await user.click(main().getByRole('button', { name: 'Lưu' }))

    expect(await main().findByRole('heading', { name: 'Chào Lê Minh' })).toBeInTheDocument()
    expect(store.writes()).toEqual([
      { method: 'PATCH', path: '/me', body: { fullName: 'Lê Minh' } },
    ])
  })

  it('FR-AUTH-12: reminds an unverified shopper and sends the link again', async () => {
    const store = fakeStore({
      user: { ...SIGNED_IN_USER, emailVerified: false },
      override: ({ path }) =>
        path === '/me/email-verification' ? new Response(null, { status: 202 }) : undefined,
    })
    renderApp('/tai-khoan')
    const user = userEvent.setup()

    await user.click(await main().findByRole('button', { name: 'Gửi lại email' }))

    expect(await main().findByText('Đã gửi. Hãy xem hộp thư.')).toBeInTheDocument()
    expect(store.writes()).toContainEqual({ method: 'POST', path: '/me/email-verification' })
  })

  it('FR-AUTH-09: changes the password and clears both fields', async () => {
    const store = fakeStore({
      override: ({ method, path }) =>
        method === 'POST' && path === '/me/password'
          ? json({ accessToken: 'moi', user: SIGNED_IN_USER })
          : undefined,
    })
    renderApp('/tai-khoan')
    const user = userEvent.setup()

    await user.type(await main().findByLabelText('Mật khẩu hiện tại'), 'mat-khau-cu')
    await user.type(main().getByLabelText('Mật khẩu mới'), 'mat-khau-moi')
    await user.click(main().getByRole('button', { name: 'Đổi mật khẩu' }))

    expect(await main().findByRole('status')).toHaveTextContent('Đã đổi mật khẩu')
    expect(main().getByLabelText('Mật khẩu hiện tại')).toHaveValue('')
    expect(store.writes()).toEqual([
      {
        method: 'POST',
        path: '/me/password',
        body: { currentPassword: 'mat-khau-cu', newPassword: 'mat-khau-moi' },
      },
    ])
  })

  it('FR-AUTH-10: lists the signed-in devices and signs one out', async () => {
    const device = { userAgent: null, ip: null, lastUsedAt: '2026-12-25T08:00:00Z' }
    const store = fakeStore({
      override: ({ method, path }) => {
        if (method === 'DELETE') return new Response(null, { status: 204 })
        if (path !== '/me/sessions') return undefined
        return json({
          data: [
            { ...device, id: 'nay', current: true },
            { ...device, id: 'kia', current: false },
          ],
        })
      },
    })
    renderApp('/tai-khoan')

    expect(await main().findByText('Thiết bị này')).toBeInTheDocument()
    const list = within(main().getByRole('list', { name: 'Thiết bị' }))
    await userEvent.click(list.getByRole('button', { name: 'Đăng xuất' }))

    expect(store.writes()).toEqual([{ method: 'DELETE', path: '/me/sessions/kia' }])
  })
})
