import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { CATEGORY_TREE, fakeApi, SPORTS } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'

const user = { id: 'u1', email: 'an@example.com', fullName: 'Nguyễn An', role: 'CUSTOMER' }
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

describe('account menu', () => {
  it('WEB-06: offers sign-in with the current page to come back to', async () => {
    fakeApi({ ...catalog, '/auth/refresh': unauthenticated })

    renderApp('/san-pham?gender=MEN')

    expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toHaveAttribute(
      'href',
      `/dang-nhap?tiep=${encodeURIComponent('/san-pham?gender=MEN')}`,
    )
  })

  it('WEB-06 (UX-03): closes on a click outside and on Escape', async () => {
    fakeApi({ ...catalog, '/auth/refresh': { accessToken: 'token', user } })
    renderApp('/')
    const ui = userEvent.setup()
    const name = await screen.findByText('Nguyễn An')
    const menu = name.closest('details')

    await ui.click(name)
    expect(menu).toHaveAttribute('open')
    await ui.click(screen.getByRole('main'))
    expect(menu).not.toHaveAttribute('open')

    await ui.click(name)
    await ui.keyboard('{Escape}')
    expect(menu).not.toHaveAttribute('open')
    expect(screen.queryByRole('link', { name: 'Tham gia' })).not.toBeInTheDocument()
  })

  it('WEB-06: restores the session from the cookie after a reload, then signs out', async () => {
    const fetchMock = fakeApi({
      ...catalog,
      '/auth/refresh': { accessToken: 'token', user },
      '/auth/logout': () => new Response(null, { status: 204 }),
    })
    renderApp('/')
    const ui = userEvent.setup()

    await ui.click(await screen.findByText('Nguyễn An'))
    await ui.click(screen.getByRole('button', { name: 'Đăng xuất' }))

    expect(await screen.findByRole('link', { name: 'Đăng nhập' })).toBeInTheDocument()
    const logoutCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/auth/logout'))
    expect(logoutCall?.[1]).toMatchObject({ method: 'POST' })
  })
})
