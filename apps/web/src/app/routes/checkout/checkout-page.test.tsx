import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { browser } from '@/lib/browser.ts'
import { json, problem, type Request } from '@/testing/mocks/fake-http.ts'
import { fakeStore, sampleAddress, type FakeSku } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const SKU: FakeSku = {
  skuId: 'a',
  size: '42',
  productName: 'Stride Pace',
  productSlug: 'stride-pace',
  colorwayName: 'Đen',
  styleCode: 'SP-001',
  unitPrice: 1_200_000,
  maxQuantity: 5,
}

function setup(options: Parameters<typeof fakeStore>[0] = {}) {
  const store = fakeStore({
    skus: [SKU],
    cart: { a: 2 },
    addresses: [sampleAddress(1), sampleAddress(2, { isDefault: true })],
    ...options,
  })
  return { ...renderApp('/thanh-toan'), store, user: userEvent.setup() }
}

const main = () => within(screen.getByRole('main'))
const orderPosts = (store: ReturnType<typeof fakeStore>) =>
  store.requests.filter((r) => r.method === 'POST' && r.path === '/orders')
/** Lần POST /orders đầu tiên trả `response`, các lần sau xử lý như thường. */
function failFirstOrder(response: () => Response) {
  let failed = false
  return (request: Request) => {
    if (failed || request.method !== 'POST' || request.path !== '/orders') return undefined
    failed = true
    return response()
  }
}

async function placeOrder(user: ReturnType<typeof userEvent.setup>) {
  const button = await main().findByRole('button', { name: 'Đặt hàng' })
  // Nút mở khi API đã báo giá
  await vi.waitFor(() => expect(button).toBeEnabled())
  await user.click(button)
}

describe('CheckoutPage', () => {
  it('FR-ORD-12: express shipping changes the total the order is placed with', async () => {
    const { user, store } = setup()

    await user.click(await main().findByRole('radio', { name: /Giao nhanh/ }))
    await placeOrder(user)

    await main().findByRole('heading', { name: 'Cảm ơn, đơn đã đặt' })
    expect(orderPosts(store)[0]?.body).toMatchObject({
      shippingMethod: 'EXPRESS',
      expectedTotal: 2_440_000,
    })
  })

  it('FR-ORD-13: a promo code lowers the total; an unknown one is explained', async () => {
    const { user, store } = setup()
    await user.click(await main().findByText('Mã ưu đãi', { selector: 'summary span' }))
    const field = () => main().getByRole('textbox', { name: 'Mã ưu đãi' })

    await user.type(field(), 'nope')
    await user.click(main().getByRole('button', { name: 'Áp dụng' }))
    expect(await main().findByRole('alert')).toHaveTextContent('Mã không tồn tại')

    await user.clear(field())
    await user.type(field(), 'sale10')
    await user.click(main().getByRole('button', { name: 'Áp dụng' }))
    expect(await main().findByText('Ưu đãi (SALE10)')).toBeInTheDocument()
    await placeOrder(user)

    await main().findByRole('heading', { name: 'Cảm ơn, đơn đã đặt' })
    expect(orderPosts(store)[0]?.body).toMatchObject({
      promoCode: 'SALE10',
      expectedTotal: 2_160_000,
    })
  })

  it('WEB-22: paying online places an ONLINE order and sends the shopper to VNPay', async () => {
    const assign = vi.spyOn(browser, 'assign').mockImplementation(() => undefined)
    const { user, store } = setup()

    await user.click(await main().findByRole('radio', { name: 'Thanh toán online qua VNPay' }))
    await placeOrder(user)

    expect(await main().findByText(/Đang chuyển sang VNPay/)).toBeInTheDocument()
    expect(orderPosts(store)[0]?.body).toMatchObject({ paymentMethod: 'ONLINE' })
    expect(assign).toHaveBeenCalledWith(expect.stringContaining('https://sandbox.vnpayment.vn/'))
  })

  it('FR-ORD-01: places the order to the default address and shows the confirmation', async () => {
    const { user, store, router } = setup()
    expect(await main().findByRole('radio', { name: /Người nhận 2/ })).toBeChecked()

    await user.type(main().getByLabelText(/Ghi chú/), '  Gọi trước khi giao  ')
    await placeOrder(user)

    expect(await main().findByRole('heading', { name: 'Cảm ơn, đơn đã đặt' })).toBeInTheDocument()
    expect(main().getByText('STR-261222-222222')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dat-hang-thanh-cong/STR-261222-222222')
    const [post] = orderPosts(store)
    expect(post?.body).toEqual({
      addressId: 'a2',
      expectedTotal: 2_400_000,
      expectedLines: [{ skuId: 'a', quantity: 2, unitPrice: 1_200_000 }],
      paymentMethod: 'COD',
      shippingMethod: 'STANDARD',
      note: 'Gọi trước khi giao',
    })
    expect(post?.idempotencyKey).toMatch(/^[\w-]{8,100}$/)
    await vi.waitFor(() =>
      expect(screen.getByRole('link', { name: 'Giỏ hàng' })).toBeInTheDocument(),
    )
  })

  it('FR-ORD-04: sends a lost order again by itself, with the same Idempotency-Key', async () => {
    const { user, store } = setup({
      override: failFirstOrder(() => new Response('Bad gateway', { status: 502 })),
    })

    await placeOrder(user)

    const done = { name: 'Cảm ơn, đơn đã đặt' }
    expect(await main().findByRole('heading', done, { timeout: 4000 })).toBeInTheDocument()
    const keys = orderPosts(store).map((post) => post.idempotencyKey)
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBe(keys[1])
  })

  it('FR-ORD-04: when the result stays unknown, keeps the page and points to the orders', async () => {
    const { user, store, router } = setup({
      override: ({ method, path }) =>
        method === 'POST' && path === '/orders' ? new Response('', { status: 502 }) : undefined,
    })

    await placeOrder(user)

    const alert = await main().findByRole('alert', {}, { timeout: 4000 })
    expect(alert).toHaveTextContent('Chưa biết đơn đã đặt được chưa')
    expect(within(alert).getByRole('link', { name: 'Đơn hàng' })).toHaveAttribute(
      'href',
      '/tai-khoan/don-hang',
    )
    expect(router.state.location.pathname).toBe('/thanh-toan')
    // Giỏ không bị tải lại: giỏ rỗng sẽ đẩy khách đi và mất luôn câu báo
    expect(store.requests.filter((r) => r.path === '/cart')).toHaveLength(1)
  })

  it('WEB-22: going back from VNPay lands on the order, not on an empty checkout', async () => {
    vi.spyOn(browser, 'assign').mockImplementation(() => undefined)
    const reload = vi.spyOn(browser, 'reload').mockImplementation(() => undefined)
    const { user } = setup()

    await user.click(await main().findByRole('radio', { name: 'Thanh toán online qua VNPay' }))
    await placeOrder(user)
    await main().findByText(/Đang chuyển sang VNPay/)

    expect(window.location.pathname).toBe('/tai-khoan/don-hang/STR-261222-222222')
    // Trình duyệt hiện lại trang từ bộ nhớ: tải lại theo URL mới
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    expect(reload).toHaveBeenCalled()
  })

  it('FR-ORD-04: a reused key keeps its message even though the cart is now empty', async () => {
    let ordered = false
    const { user } = setup({
      override: ({ method, path }) => {
        if (ordered && method === 'GET' && path === '/cart')
          return json({ items: [], itemCount: 0, subtotal: 0, shippingFee: 0, total: 0 })
        if (method !== 'POST' || path !== '/orders') return undefined
        ordered = true
        return problem(409, 'IDEMPOTENCY_KEY_REUSED')
      },
    })

    await placeOrder(user)

    expect(await main().findByText(/Đơn của bạn có thể đã được tạo/)).toBeInTheDocument()
  })

  it('FR-ORD-03: shows the new total when the price changed and lets the shopper confirm', async () => {
    const { user, store } = setup({
      override: failFirstOrder(() =>
        problem(409, 'PRICE_CHANGED', [{ expectedTotal: 2_400_000, total: 2_600_000 }]),
      ),
    })

    await placeOrder(user)

    expect(await main().findByRole('alert')).toHaveTextContent(/Tổng mới là 2\.600\.000/)
    await placeOrder(user)
    expect(await main().findByRole('heading', { name: 'Cảm ơn, đơn đã đặt' })).toBeInTheDocument()
    expect(store.requests.filter((r) => r.path === '/cart').length).toBeGreaterThan(1)
  })

  it('FR-ORD-03: refreshes the cart if the items changed without changing the total', async () => {
    const { user, store } = setup({
      override: failFirstOrder(() => problem(409, 'VERSION_CONFLICT', [])),
    })
    await placeOrder(user)
    expect(await main().findByRole('alert')).toHaveTextContent('Giỏ hàng đã thay đổi')
    await vi.waitFor(() =>
      expect(store.requests.filter((r) => r.path === '/cart').length).toBeGreaterThan(1),
    )
    expect(orderPosts(store)).toHaveLength(1)
  })

  it('FR-ORD-02: names the line that is short', async () => {
    const { user } = setup({
      override: failFirstOrder(() =>
        problem(409, 'OUT_OF_STOCK', [{ skuId: 'a', requested: 2, available: 1 }]),
      ),
    })

    await placeOrder(user)

    expect(await main().findByRole('alert')).toHaveTextContent('Stride Pace size 42 chỉ còn 1')
  })

  it('FR-AUTH-06: adds an address on the spot and ships to it', async () => {
    const { user, store } = setup({ addresses: [] })

    const fields: [string, string][] = [
      ['Tên người nhận', 'Lê Hùng'],
      ['Số điện thoại', '0912345678'],
      ['Số nhà, tên đường', '12 Lê Lợi'],
    ]
    for (const [label, value] of fields) await user.type(await main().findByLabelText(label), value)
    await main().findByRole('option', { name: 'Thành phố Hồ Chí Minh' })
    await user.selectOptions(main().getByLabelText('Tỉnh, thành phố'), 'Thành phố Hồ Chí Minh')
    await user.selectOptions(main().getByLabelText('Phường, xã'), 'Phường Sài Gòn')
    await user.click(main().getByRole('button', { name: 'Lưu địa chỉ' }))
    expect(await main().findByRole('radio', { name: /Lê Hùng/ })).toBeChecked()
    await placeOrder(user)

    expect(await main().findByRole('heading', { name: 'Cảm ơn, đơn đã đặt' })).toBeInTheDocument()
    expect(orderPosts(store)[0]?.body).toMatchObject({ addressId: 'a100' })
  })

  it('FR-ORD-07: sends an empty cart back to the cart page', async () => {
    const { router } = setup({ cart: {} })

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/gio-hang'))
  })

  it('FR-CART-04: does not offer checkout while a line cannot be ordered', async () => {
    setup({ skus: [{ ...SKU, maxQuantity: 0 }] })

    expect(await main().findByText(/chưa đặt được/)).toBeInTheDocument()
    expect(main().queryByRole('button', { name: 'Đặt hàng' })).not.toBeInTheDocument()
  })

  it('FR-ORD-01: sends a signed-out shopper to sign in', async () => {
    const { router } = setup({ signedIn: false })

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/dang-nhap'))
    expect(router.state.location.search).toBe(`?tiep=${encodeURIComponent('/thanh-toan')}`)
  })
})
