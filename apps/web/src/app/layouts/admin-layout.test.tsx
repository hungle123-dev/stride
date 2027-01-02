import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { ADMIN_USER } from '@/testing/mocks/fake-admin.ts'
import { CATEGORY_TREE, fakeApi, SPORTS } from '@/testing/mocks/fake-api.ts'
import { json } from '@/testing/mocks/fake-http.ts'
import { renderApp } from '@/testing/render.tsx'

const customer = {
  id: 'u1',
  email: 'an@example.com',
  fullName: 'Nguyễn An',
  role: 'CUSTOMER',
  permissions: [],
}
const admin = ADMIN_USER
const catalog = { '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } }
const unauthenticated = () =>
  new Response(JSON.stringify({ status: 401, code: 'UNAUTHENTICATED', title: 'x' }), {
    status: 401,
    headers: { 'Content-Type': 'application/problem+json' },
  })

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

describe('admin shell', () => {
  it('FR-AUTH-07: shows staff the admin sections', async () => {
    fakeApi({ '/auth/refresh': { accessToken: 'token', user: admin } })

    renderApp('/admin')

    const nav = await screen.findByRole('navigation', { name: 'Quản trị' })
    expect(within(nav).getByRole('link', { name: 'Đơn hàng' })).toHaveAttribute(
      'href',
      '/admin/don-hang',
    )
    expect(screen.getByRole('heading', { name: 'Tổng quan' })).toBeInTheDocument()
  })

  it('FR-AUTH-07: tells a customer the page is for staff only', async () => {
    fakeApi({ '/auth/refresh': { accessToken: 'token', user: customer } })

    renderApp('/admin')

    expect(
      await screen.findByRole('heading', { name: 'Bạn không có quyền vào trang quản trị' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Quản trị' })).not.toBeInTheDocument()
  })

  it('FR-ADM-12: takes warehouse staff to orders and hides the sections they may not use', async () => {
    const warehouse = {
      ...ADMIN_USER,
      role: 'WAREHOUSE',
      permissions: ['order:manage', 'return:manage', 'stock:view', 'stock:edit'],
    }
    fakeApi({ '/auth/refresh': { accessToken: 'token', user: warehouse } })

    const { router } = renderApp('/admin')

    const nav = await screen.findByRole('navigation', { name: 'Quản trị' })
    expect(router.state.location.pathname).toBe('/admin/don-hang')
    expect(within(nav).getByRole('link', { name: 'Tồn kho' })).toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: 'Tổng quan' })).not.toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: 'Sản phẩm' })).not.toBeInTheDocument()
  })

  it('FR-AUTH-17: takes staff without a second step to the setup, then lets them in', async () => {
    let enabled = false
    fakeApi({
      ...catalog,
      '/auth/refresh': { accessToken: 'token', user: { ...admin, emailVerified: true } },
      // Cùng đường dẫn cho GET (trạng thái) và POST (khoá mới), nên trả chung một thân
      '/me/two-factor': () =>
        json({ enabled, required: true, recoveryCodesLeft: 8, secret: 'JBSWY3DP', otpauthUrl: '' }),
      '/me/two-factor/confirmation': () => {
        enabled = true
        return json({ recoveryCodes: ['AAAAA-BBBBB'] })
      },
    })
    const { router } = renderApp('/admin')
    const ui = userEvent.setup()

    await ui.type(await screen.findByLabelText('Mật khẩu'), 'mat-khau')
    expect(router.state.location.pathname).toBe('/tai-khoan')
    await ui.click(screen.getByRole('button', { name: 'Bật xác thực hai lớp' }))
    await ui.type(await screen.findByLabelText('Mã 6 số trong ứng dụng'), '123456')
    await ui.click(screen.getByRole('button', { name: 'Xác nhận' }))
    expect(await screen.findByText('AAAAA-BBBBB')).toBeInTheDocument()

    await ui.click(screen.getByRole('link', { name: 'Vào trang quản trị' }))
    expect(await screen.findByRole('navigation', { name: 'Quản trị' })).toBeInTheDocument()
  })

  it('FR-AUTH-07: sends a signed-out visitor to sign in, then back', async () => {
    fakeApi({ ...catalog, '/auth/refresh': unauthenticated })

    const { router } = renderApp('/admin')

    expect(await screen.findByRole('heading', { name: /^Đăng nhập/ })).toBeInTheDocument()
    expect(router.state.location.search).toBe(`?tiep=${encodeURIComponent('/admin')}`)
  })
})

describe('account menu', () => {
  it('FR-AUTH-07: offers "Quản trị" to staff only', async () => {
    fakeApi({ ...catalog, '/auth/refresh': { accessToken: 'token', user: admin } })
    renderApp('/')
    const ui = userEvent.setup()

    await ui.click(await screen.findByText('Quản trị Stride'))

    expect(screen.getByRole('link', { name: 'Quản trị' })).toHaveAttribute('href', '/admin')
  })

  it('FR-AUTH-07: hides "Quản trị" from customers', async () => {
    fakeApi({ ...catalog, '/auth/refresh': { accessToken: 'token', user: customer } })
    renderApp('/')
    const ui = userEvent.setup()

    await ui.click(await screen.findByText('Nguyễn An'))

    expect(screen.queryByRole('link', { name: 'Quản trị' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Đơn hàng' })).toBeInTheDocument()
  })
})
