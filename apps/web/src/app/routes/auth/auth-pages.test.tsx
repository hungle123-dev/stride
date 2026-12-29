import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { CATEGORY_TREE, fakeApi, SPORTS } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'
import { safeNextPath } from '@/utils/safe-redirect.ts'

const user = {
  id: 'u1',
  email: 'an@example.com',
  fullName: 'Nguyễn An',
  role: 'CUSTOMER',
  permissions: [],
}
const catalog = { '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } }
const problem = (
  status: number,
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) =>
  new Response(JSON.stringify({ status, title: 'x', ...body }), {
    status,
    headers: { 'Content-Type': 'application/problem+json', ...headers },
  })
const signedOut = () => problem(401, { code: 'UNAUTHENTICATED' })

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

async function fillLogin(email: string, password: string) {
  const ui = userEvent.setup()
  await ui.type(await screen.findByLabelText('Email'), email)
  await ui.type(screen.getByLabelText('Mật khẩu'), password)
  await ui.click(screen.getByRole('button', { name: 'Đăng nhập' }))
}

describe('login page', () => {
  it('WEB-05: signs in and goes back to the page in ?tiep=', async () => {
    fakeApi({ ...catalog, '/auth/refresh': signedOut, '/auth/login': { accessToken: 't', user } })
    const { router } = renderApp(`/dang-nhap?tiep=${encodeURIComponent('/san-pham?gender=MEN')}`)

    await fillLogin('an@example.com', 'Chay-bo-moi-sang-7')

    expect(await screen.findByText('Nguyễn An')).toBeInTheDocument()
    expect(router.state.location.pathname + router.state.location.search).toBe(
      '/san-pham?gender=MEN',
    )
  })

  it('WEB-05: coming from checkout, offers the sign-up form on the same page', async () => {
    fakeApi({ ...catalog, '/auth/refresh': signedOut })
    renderApp('/dang-nhap?tiep=%2Fthanh-toan')

    expect(await screen.findByRole('form', { name: 'Đăng nhập' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'Khách mới? Tạo tài khoản' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Tạo tài khoản' })).not.toBeInTheDocument()
  })

  it('WEB-05: shows INVALID_CREDENTIALS as one message and keeps the form', async () => {
    fakeApi({
      ...catalog,
      '/auth/refresh': signedOut,
      '/auth/login': () => problem(401, { code: 'INVALID_CREDENTIALS' }),
    })
    renderApp('/dang-nhap')

    await fillLogin('an@example.com', 'sai-mat-khau')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Email hoặc mật khẩu không đúng.')
    expect(alert).toHaveFocus()
  })

  it('FR-AUTH-16: asks for the second code only after the server does', async () => {
    const fetchMock = fakeApi({
      ...catalog,
      '/auth/refresh': signedOut,
      '/auth/login': () => problem(401, { code: 'TWO_FACTOR_REQUIRED' }),
    })
    renderApp('/dang-nhap')
    const ui = userEvent.setup()
    await fillLogin('an@example.com', 'mat-khau-dung')
    const code = await screen.findByLabelText('Mã xác thực')
    expect(code).toHaveFocus()

    await ui.type(code, '123456')
    await ui.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    const [, options] = fetchMock.mock.calls.at(-1) ?? []
    expect(String(options?.body)).toContain('"code":"123456"')
  })

  it('WEB-05: says how long to wait after TOO_MANY_REQUESTS', async () => {
    fakeApi({
      ...catalog,
      '/auth/refresh': signedOut,
      '/auth/login': () => problem(429, { code: 'TOO_MANY_REQUESTS' }, { 'Retry-After': '540' }),
    })
    renderApp('/dang-nhap')

    await fillLogin('an@example.com', 'sai-mat-khau')

    expect(await screen.findByRole('alert')).toHaveTextContent('thử lại sau 9 phút')
  })

  it('WEB-05: ties empty-field errors to the inputs and focuses the first one', async () => {
    const fetchMock = fakeApi({ ...catalog, '/auth/refresh': signedOut })
    renderApp('/dang-nhap')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Đăng nhập' }))

    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Nhập email.')
    expect(email).toHaveFocus()
    expect(screen.getByLabelText('Mật khẩu')).toHaveAccessibleDescription('Nhập mật khẩu.')
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('/auth/login'))).toBe(false)
  })

  it('WEB-05: sends a signed-in visitor straight on', async () => {
    fakeApi({ ...catalog, '/auth/refresh': { accessToken: 't', user } })
    const { router } = renderApp('/dang-nhap?tiep=%2Fsan-pham')

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/san-pham'))
  })
})

describe('register page', () => {
  async function fillRegister(password = 'Chay-bo-moi-sang-7') {
    const ui = userEvent.setup()
    await ui.type(await screen.findByLabelText('Họ và tên'), 'Nguyễn An')
    await ui.type(screen.getByLabelText('Email'), 'an@example.com')
    await ui.type(screen.getByLabelText('Mật khẩu'), password)
    await ui.click(screen.getByRole('button', { name: 'Tạo tài khoản' }))
  }

  it('WEB-05: creates the account and signs in', async () => {
    fakeApi({
      ...catalog,
      '/auth/refresh': signedOut,
      '/auth/register': { accessToken: 't', user },
    })
    const { router } = renderApp('/dang-ky')

    await fillRegister()

    expect(await screen.findByText('Nguyễn An')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('WEB-05: puts EMAIL_TAKEN on the email field', async () => {
    fakeApi({
      ...catalog,
      '/auth/refresh': signedOut,
      '/auth/register': () => problem(409, { code: 'EMAIL_TAKEN' }),
    })
    renderApp('/dang-ky')

    await fillRegister()

    const email = await screen.findByLabelText('Email')
    await vi.waitFor(() => expect(email).toHaveAccessibleDescription('Email này đã được đăng ký.'))
    expect(email).toHaveFocus()
  })

  it('WEB-05: maps VALIDATION_ERROR paths to fields, e.g. a common password', async () => {
    fakeApi({
      ...catalog,
      '/auth/refresh': signedOut,
      '/auth/register': () =>
        problem(400, {
          code: 'VALIDATION_ERROR',
          errors: [{ path: 'password', message: 'Mật khẩu này quá phổ biến, dễ bị đoán' }],
        }),
    })
    renderApp('/dang-ky')

    await fillRegister('password1')

    const password = screen.getByLabelText('Mật khẩu')
    await vi.waitFor(() => expect(password).toHaveAttribute('aria-invalid', 'true'))
    expect(password).toHaveAccessibleDescription(expect.stringContaining('quá phổ biến'))
  })

  it('WEB-05: checks password length before sending', async () => {
    fakeApi({ ...catalog, '/auth/refresh': signedOut })
    renderApp('/dang-ky')

    await fillRegister('ngan')

    expect(screen.getByLabelText('Mật khẩu')).toHaveAccessibleDescription(
      expect.stringContaining('ít nhất 8 ký tự'),
    )
  })
})

describe('safeNextPath', () => {
  it('WEB-05: only accepts in-site paths', () => {
    expect(safeNextPath('/san-pham?gender=MEN')).toBe('/san-pham?gender=MEN')
    for (const bad of [
      null,
      '',
      '//evil.example',
      '/\\evil.example',
      'https://evil.example',
      '/dang-nhap?tiep=/x',
    ]) {
      expect(safeNextPath(bad)).toBe('/')
    }
  })
})
