import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../shared/api-client.ts'
import { CATEGORY_TREE, mockApi, SPORTS } from '../../test/mock-api.ts'
import { renderApp } from '../../test/render.tsx'

const customer = { id: 'u1', email: 'an@example.com', fullName: 'Nguyễn An', role: 'CUSTOMER' }
const admin = { id: 'u2', email: 'admin@stride.local', fullName: 'Quản trị Stride', role: 'ADMIN' }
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
    mockApi({ '/auth/refresh': { accessToken: 'token', user: admin } })

    renderApp('/admin')

    const nav = await screen.findByRole('navigation', { name: 'Quản trị' })
    expect(within(nav).getByRole('link', { name: 'Đơn hàng' })).toHaveAttribute(
      'href',
      '/admin/don-hang',
    )
    expect(screen.getByRole('heading', { name: 'Quản trị' })).toBeInTheDocument()
  })

  it('FR-AUTH-07: tells a customer the page is for staff only', async () => {
    mockApi({ '/auth/refresh': { accessToken: 'token', user: customer } })

    renderApp('/admin')

    expect(
      await screen.findByRole('heading', { name: 'Bạn không có quyền vào trang quản trị' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Quản trị' })).not.toBeInTheDocument()
  })

  it('FR-AUTH-07: sends a signed-out visitor to sign in, then back', async () => {
    mockApi({ ...catalog, '/auth/refresh': unauthenticated })

    const { router } = renderApp('/admin')

    expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument()
    expect(router.state.location.search).toBe(`?tiep=${encodeURIComponent('/admin')}`)
  })
})

describe('account menu', () => {
  it('FR-AUTH-07: offers "Quản trị" to staff only', async () => {
    mockApi({ ...catalog, '/auth/refresh': { accessToken: 'token', user: admin } })
    renderApp('/')
    const ui = userEvent.setup()

    await ui.click(await screen.findByText('Quản trị Stride'))

    expect(screen.getByRole('link', { name: 'Quản trị' })).toHaveAttribute('href', '/admin')
  })

  it('FR-AUTH-07: hides "Quản trị" from customers', async () => {
    mockApi({ ...catalog, '/auth/refresh': { accessToken: 'token', user: customer } })
    renderApp('/')
    const ui = userEvent.setup()

    await ui.click(await screen.findByText('Nguyễn An'))

    expect(screen.queryByRole('link', { name: 'Quản trị' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Đơn của tôi' })).toBeInTheDocument()
  })
})
