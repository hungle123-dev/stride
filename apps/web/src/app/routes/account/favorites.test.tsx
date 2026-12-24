import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { CATEGORY_TREE, SPORTS } from '@/testing/mocks/fake-api.ts'
import { json, noContent, problem, readRequest, type Request } from '@/testing/mocks/fake-http.ts'
import { SIGNED_IN_USER } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'
import type { ProductCardData } from '@/types/api.ts'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const card = (slug: string, name: string): ProductCardData => ({
  productSlug: slug,
  styleCode: `${slug.toUpperCase()}-1`,
  name,
  colorwayName: 'Đen/Trắng',
  subtitle: 'Chạy bộ · Nam',
  image: null,
  price: 3_290_000,
  salePrice: null,
  discountPercent: null,
  colorwayCount: 1,
  badges: [],
  isSoldOut: false,
  rating: null,
})

const PACE = card('stride-pace', 'Stride Pace')
const VOLT = card('stride-volt', 'Stride Volt')

const EMPTY_CART = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shippingFee: 0,
  total: 0,
  canCheckout: false,
}
const NO_FILTERS = { gender: [], category: [], sport: [], size: [], color: [] }
const FACETS = { ...NO_FILTERS, total: 1, onSale: 0, price: null }

/** Server giả có danh sách yêu thích trong bộ nhớ; `putFails` giả lập server từ chối khi thêm. */
function fakeServer(initial: ProductCardData[], { signedIn = true, putFails = '' } = {}) {
  let favorites = [...initial]
  const writes: Request[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = readRequest(input, init)
    const { method, path } = request
    if (path === '/categories') return json({ data: CATEGORY_TREE })
    if (path === '/sports') return json({ data: SPORTS })
    if (path === '/auth/refresh') {
      return signedIn
        ? json({ accessToken: 't', user: SIGNED_IN_USER })
        : problem(401, 'UNAUTHENTICATED')
    }
    if (path === '/auth/login') return json({ accessToken: 't', user: SIGNED_IN_USER })
    if (path === '/me/cart' || path === '/cart') return json(EMPTY_CART)
    // Trang danh sách sản phẩm: một thẻ chưa thích, để thử thêm từ đó
    if (path.startsWith('/products/facets')) return json(FACETS)
    if (path.startsWith('/products')) {
      return json({ data: [VOLT], meta: { page: 1, limit: 24, total: 1, totalPages: 1 } })
    }
    if (path === '/me/favorites/slugs') return json({ data: favorites.map((c) => c.productSlug) })
    if (path.startsWith('/me/favorites?')) {
      return json({
        data: favorites,
        meta: { page: 1, limit: 24, total: favorites.length, totalPages: 1 },
      })
    }
    const slug = /^\/me\/favorites\/([a-z0-9-]+)$/.exec(path)?.[1]
    if (slug === undefined) return problem(404, 'NOT_FOUND')
    writes.push(request)
    if (method === 'PUT' && putFails !== '') return problem(422, putFails)
    favorites = favorites.filter((c) => c.productSlug !== slug)
    if (method === 'PUT') favorites.unshift(card(slug, slug))
    return noContent()
  })
  return { writes }
}

const heart = (name: string) => screen.findByRole('button', { name: `Yêu thích ${name}` })

describe('favorites page and heart button', () => {
  it('FR-FAV-02, FR-FAV-03: lists saved products, each heart pressed', async () => {
    fakeServer([VOLT, PACE])
    renderApp('/tai-khoan/yeu-thich')

    const list = await screen.findByRole('list', { name: 'Sản phẩm yêu thích' })
    const names = within(list).getAllByRole('heading')
    expect(names.map((h) => h.textContent)).toEqual(['Stride Volt', 'Stride Pace'])
    expect(await heart('Stride Pace')).toHaveAttribute('aria-pressed', 'true')
  })

  it('FR-FAV-01: un-pressing a heart removes the product and sends one DELETE', async () => {
    const server = fakeServer([VOLT, PACE])
    renderApp('/tai-khoan/yeu-thich')
    await screen.findByRole('button', { name: 'Yêu thích Stride Pace', pressed: true })

    await userEvent.click(await heart('Stride Pace'))

    expect(await screen.findByRole('button', { name: 'Yêu thích Stride Volt' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Stride Pace' })).not.toBeInTheDocument()
    expect(server.writes.map((w) => `${w.method} ${w.path}`)).toEqual([
      'DELETE /me/favorites/stride-pace',
    ])
  })

  it('FR-FAV-02: an empty list points to the products page', async () => {
    fakeServer([])
    renderApp('/tai-khoan/yeu-thich')

    expect(await screen.findByText(/Bạn chưa lưu sản phẩm nào/)).toBeVisible()
    expect(screen.getByRole('link', { name: 'Xem sản phẩm' })).toHaveAttribute('href', '/san-pham')
  })

  it('FR-FAV-01, FR-FAV-03: pressing a heart on the product list saves it', async () => {
    const server = fakeServer([PACE])
    renderApp('/san-pham')
    const button = await heart('Stride Volt')
    expect(button).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(button)

    expect(await heart('Stride Volt')).toHaveAttribute('aria-pressed', 'true')
    expect(server.writes.map((w) => `${w.method} ${w.path}`)).toEqual([
      'PUT /me/favorites/stride-volt',
    ])
  })

  it('FR-FAV-01: a full list says why and the heart goes back to un-pressed', async () => {
    fakeServer([PACE], { putFails: 'FAVORITES_FULL' })
    renderApp('/san-pham')

    await userEvent.click(await heart('Stride Volt'))

    expect(await screen.findByRole('alert')).toHaveTextContent(/đã đủ 100 sản phẩm/)
    expect(await heart('Stride Volt')).toHaveAttribute('aria-pressed', 'false')
  })

  it('FR-FAV-01: a guest pressing a heart goes to log in, then comes back', async () => {
    const server = fakeServer([], { signedIn: false })
    const { router } = renderApp('/san-pham?gender=MEN')

    await userEvent.click(await heart('Stride Volt'))

    expect(router.state.location.pathname).toBe('/dang-nhap')
    expect(router.state.location.search).toBe(`?tiep=${encodeURIComponent('/san-pham?gender=MEN')}`)
    expect(server.writes).toEqual([])
  })

  it('FR-FAV-01 (UX-02): the heart a guest pressed is saved right after signing in', async () => {
    const server = fakeServer([], { signedIn: false })
    renderApp('/san-pham')
    const user = userEvent.setup()
    await user.click(await heart('Stride Volt'))

    await user.type(await screen.findByLabelText('Email'), 'an@example.com')
    await user.type(screen.getByLabelText('Mật khẩu'), 'Chay-bo-moi-sang-7')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    await vi.waitFor(async () =>
      expect(await heart('Stride Volt')).toHaveAttribute('aria-pressed', 'true'),
    )
    expect(server.writes.map((w) => `${w.method} ${w.path}`)).toEqual([
      'PUT /me/favorites/stride-volt',
    ])
  })

  it('FR-FAV-01 (UX-02): a removed product comes back on undo', async () => {
    const server = fakeServer([VOLT])
    renderApp('/tai-khoan/yeu-thich')
    await userEvent.click(await screen.findByRole('button', { name: /Volt/, pressed: true }))

    await userEvent.click(await screen.findByRole('button', { name: 'Hoàn tác' }))

    await vi.waitFor(() => expect(server.writes.at(-1)?.method).toBe('PUT'))
  })
})
