import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { browser } from '@/lib/browser.ts'
import { json, problem } from '@/testing/mocks/fake-http.ts'
import { fakeStore, sampleOrder } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

function setup(url: string, options: Parameters<typeof fakeStore>[0] = {}) {
  const store = fakeStore(options)
  return { ...renderApp(url), store, user: userEvent.setup() }
}

const main = () => within(screen.getByRole('main'))

describe('OrderPlacedPage', () => {
  it.each(['CANCELLED', 'ONLINE'] as const)(
    'WEB-22: redirects %s orders to their actual status',
    async (kind) => {
      const order = sampleOrder(
        1,
        kind === 'CANCELLED' ? { status: 'CANCELLED' } : { paymentMethod: 'ONLINE' },
      )
      const { router } = setup('/dat-hang-thanh-cong/' + order.code, { orders: [order] })
      await vi.waitFor(
        () => expect(router.state.location.pathname).toBe('/tai-khoan/don-hang/' + order.code),
        { timeout: 5000 },
      )
      expect(main().queryByText('Cảm ơn, đơn đã đặt')).not.toBeInTheDocument()
    },
  )
})

describe('MyOrdersPage', () => {
  it('FR-ORD-08: lists my orders newest first with paging', async () => {
    const orders = Array.from({ length: 11 }, (_, i) => sampleOrder(i + 1))
    const { router, user } = setup('/tai-khoan/don-hang', { orders })

    const links = await main().findAllByRole('link', { name: /^STR-/ })
    expect(links).toHaveLength(10)
    expect(links[0]).toHaveTextContent(orders[10]?.code ?? '')
    expect(main().getAllByText('Chờ xác nhận')).toHaveLength(10)
    await user.click(main().getByRole('link', { name: 'Trang sau' }))

    expect(router.state.location.search).toBe('?page=2')
    expect(await main().findByRole('link', { name: orders[0]?.code ?? '' })).toHaveAttribute(
      'href',
      `/tai-khoan/don-hang/${orders[0]?.code}`,
    )
  })

  it('WEB-22: shows whether an online order is paid and how long is left to pay', async () => {
    const dueAt = new Date(Date.now() + 10 * 60_000).toISOString()
    const orders = [
      sampleOrder(1, { paymentMethod: 'ONLINE', paymentStatus: 'PAID' }),
      sampleOrder(2, { paymentMethod: 'ONLINE', paymentDueAt: dueAt }),
      sampleOrder(3),
    ]
    setup('/tai-khoan/don-hang', { orders })

    expect(await main().findByText('Chờ thanh toán, còn 10 phút')).toBeInTheDocument()
    expect(main().getByText('Đã thanh toán')).toBeInTheDocument()
    // Đơn COD chưa giao không có gì để báo về tiền, chỉ ghi cách trả
    expect(main().getAllByText(/^(Chờ|Đã|Chưa) thanh toán/)).toHaveLength(2)
  })

  it('FR-ORD-08: invites a shopper with no orders to start shopping', async () => {
    setup('/tai-khoan/don-hang')

    expect(await main().findByText('Chưa có đơn mua')).toBeInTheDocument()
  })

  it('FR-ORD-08: is reachable from the account menu', async () => {
    const { user, router } = setup('/')

    await user.click(await screen.findByText('Nguyễn An'))
    await user.click(screen.getByRole('link', { name: 'Đơn hàng' }))

    expect(router.state.location.pathname).toBe('/tai-khoan/don-hang')
  })

  it('FR-ORD-08: sends a signed-out shopper to sign in', async () => {
    const { router } = setup('/tai-khoan/don-hang?page=2', { signedIn: false })

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/dang-nhap'))
    expect(router.state.location.search).toBe(
      `?tiep=${encodeURIComponent('/tai-khoan/don-hang?page=2')}`,
    )
  })
})

describe('OrderDetailPage', () => {
  it('WEB-22: an unpaid online order shows its method and the time left to pay', async () => {
    const online = sampleOrder(6, {
      paymentMethod: 'ONLINE',
      paymentDueAt: new Date(Date.now() + 4.5 * 60_000).toISOString(),
    })
    setup(`/tai-khoan/don-hang/${online.code}`, { orders: [online] })

    expect(
      await main().findByText(
        /Thanh toán online qua VNPay · Giao tiêu chuẩn · Chờ thanh toán, còn 5 phút/,
      ),
    ).toBeInTheDocument()
  })

  const pending = sampleOrder(5, { note: 'Gọi trước khi giao' })
  const detailUrl = `/tai-khoan/don-hang/${pending.code}`

  it('FR-REV-01: a delivered order links each item to its review form', async () => {
    const delivered = sampleOrder(8, { status: 'DELIVERED' })
    setup(`/tai-khoan/don-hang/${delivered.code}`, { orders: [delivered] })

    expect(await main().findByRole('link', { name: 'Viết đánh giá Giày 8' })).toHaveAttribute(
      'href',
      '/san-pham/giay-8?mau=ST-8#danh-gia',
    )
  })

  it('FR-ORD-11: shows the order with its status history', async () => {
    setup(detailUrl, { orders: [pending] })

    expect(await main().findByRole('heading', { name: `Đơn ${pending.code}` })).toBeInTheDocument()
    expect(main().getByText('Ghi chú: Gọi trước khi giao')).toBeInTheDocument()
    expect(main().getByRole('list', { name: 'Sản phẩm đã đặt' })).toHaveTextContent('Giày 5')
    const history = main().getByRole('list', { name: 'Lịch sử trạng thái' })
    expect(within(history).getAllByRole('listitem')).toHaveLength(1)
    expect(history).toHaveTextContent('Chờ xác nhận · 15:00 05/12/2026')
  })

  it('FR-ORD-10: cancels a pending order after confirming, with a reason', async () => {
    const { user, store } = setup(detailUrl, { orders: [pending] })

    await user.click(await main().findByRole('button', { name: 'Huỷ đơn' }))
    await user.type(main().getByLabelText(/Lý do/), 'Đặt nhầm size')
    await user.click(main().getByRole('button', { name: 'Xác nhận huỷ' }))

    expect(await main().findAllByText('Đã huỷ')).toHaveLength(2)
    expect(main().getByText('Lý do: Đặt nhầm size')).toBeInTheDocument()
    expect(main().queryByRole('button', { name: 'Huỷ đơn' })).not.toBeInTheDocument()
    expect(store.writes()).toEqual([
      {
        method: 'POST',
        path: `/orders/${pending.code}/cancellation`,
        body: { reason: 'Đặt nhầm size' },
      },
    ])
  })

  it('FR-ORD-10: changing one’s mind keeps the order', async () => {
    const { user, store } = setup(detailUrl, { orders: [pending] })

    await user.click(await main().findByRole('button', { name: 'Huỷ đơn' }))
    await user.click(main().getByRole('button', { name: 'Không huỷ' }))

    expect(main().getByRole('button', { name: 'Huỷ đơn' })).toBeInTheDocument()
    expect(store.writes()).toEqual([])
  })

  it('BR-08: offers no cancel button once the order is confirmed', async () => {
    const confirmed = sampleOrder(6, { status: 'CONFIRMED' })
    setup(`/tai-khoan/don-hang/${confirmed.code}`, { orders: [confirmed] })

    expect(await main().findByRole('listitem', { current: 'step' })).toHaveTextContent(
      'Đã xác nhận',
    )
    expect(main().queryByRole('button', { name: 'Huỷ đơn' })).not.toBeInTheDocument()
  })

  it('BR-08: explains and reloads when the order was confirmed meanwhile', async () => {
    let refused = false
    const { user, store } = setup(detailUrl, {
      orders: [pending],
      override: ({ method, path }) => {
        if (method === 'POST') {
          refused = true
          return problem(409, 'INVALID_TRANSITION', [{ from: 'CONFIRMED', to: 'CANCELLED' }])
        }
        return refused && path === `/orders/${pending.code}`
          ? json({ ...pending, status: 'CONFIRMED' })
          : undefined
      },
    })
    const detailLoads = () =>
      store.requests.filter((r) => r.method === 'GET' && r.path === `/orders/${pending.code}`)

    await user.click(await main().findByRole('button', { name: 'Huỷ đơn' }))
    await user.click(main().getByRole('button', { name: 'Xác nhận huỷ' }))

    await vi.waitFor(() => expect(detailLoads()).toHaveLength(2))
    expect(await main().findByRole('listitem', { current: 'step' })).toHaveTextContent(
      'Đã xác nhận',
    )
    expect(main().getByRole('alert')).toHaveTextContent(/không huỷ được nữa/)
  })

  it("FR-ORD-09: shows not found for an order that is missing or someone else's", async () => {
    setup('/tai-khoan/don-hang/STR-261201-ZZZZZZ')

    expect(await main().findByRole('heading', { name: 'Không tìm thấy trang' })).toBeInTheDocument()
  })
})

describe('OrderDetailPage, back from VNPay', () => {
  const online = () =>
    sampleOrder(7, {
      paymentMethod: 'ONLINE',
      paymentDueAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    })
  // VNPay gắn kết quả vào URL; trang không được tin chúng (BR-15)
  const returnUrl = (code: string) =>
    `/tai-khoan/don-hang/${code}?vnp_TxnRef=abc&vnp_ResponseCode=00&vnp_TransactionStatus=00`

  it('WEB-22: hides retry after the payment deadline', async () => {
    const order = { ...online(), paymentDueAt: new Date(Date.now() - 1000).toISOString() }
    setup('/tai-khoan/don-hang/' + order.code, { orders: [order] })
    expect(await main().findByText(/Đã quá hạn thanh toán/)).toBeInTheDocument()
    expect(main().queryByRole('button', { name: 'Thanh toán lại' })).not.toBeInTheDocument()
  })
  it('FR-ORD-08: shows an outstanding refund instead of thanking the buyer for a cancelled order', async () => {
    const order = {
      ...online(),
      status: 'CANCELLED' as const,
      paymentStatus: 'PAID' as const,
      refundStatus: 'PENDING' as const,
      paymentDueAt: null,
    }
    setup(returnUrl(order.code), { orders: [order] })
    expect(await main().findByText(/đang chờ hoàn tiền/)).toBeInTheDocument()
    expect(main().queryByText(/đã nhận thanh toán/)).not.toBeInTheDocument()
  })
  it('WEB-22: keeps the order on screen when a background reload fails', async () => {
    const order = online()
    let reads = 0
    setup(returnUrl(order.code), {
      orders: [order],
      override: (request) => {
        if (request.method !== 'GET' || request.path !== `/orders/${order.code}`) return undefined
        reads++
        return reads === 1 ? json(order) : problem(500, 'INTERNAL_ERROR')
      },
    })

    await vi.waitFor(() => expect(reads).toBeGreaterThan(2), { timeout: 10_000 })
    expect(main().getByRole('heading', { name: `Đơn ${order.code}` })).toBeInTheDocument()
  }, 15_000)
  it('WEB-22: offers to pay again at once when the gateway reported the attempt failed', async () => {
    const order = { ...online(), lastPaymentFailed: true }
    setup(returnUrl(order.code), { orders: [order] })

    expect(await main().findByRole('button', { name: 'Thanh toán lại' })).toBeEnabled()
    expect(main().getByText(/chưa thành công/)).toBeInTheDocument()
  })
  it('BR-15: asks the server again until the order is paid, ignoring vnp_ResponseCode', async () => {
    const order = online()
    let reads = 0
    setup(returnUrl(order.code), {
      orders: [order],
      override: (request) => {
        if (request.method !== 'GET' || request.path !== `/orders/${order.code}`) return undefined
        reads++
        return json(reads < 2 ? order : { ...order, paymentStatus: 'PAID', paymentDueAt: null })
      },
    })

    expect(await main().findByRole('status')).toHaveTextContent('Đang chờ VNPay xác nhận')
    expect(
      await main().findByText(/đã nhận thanh toán/, {}, { timeout: 5_000 }),
    ).toBeInTheDocument()
    expect(reads).toBeGreaterThanOrEqual(2)
  })

  it('WEB-22: after 60 seconds without a result, offers to pay again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const order = online()
      setup(returnUrl(order.code), { orders: [order] })
      await main().findByRole('status')

      await vi.advanceTimersByTimeAsync(61_000)

      expect(await main().findByText(/Chưa nhận được kết quả từ VNPay/)).toBeInTheDocument()
      expect(main().getByRole('button', { name: 'Thanh toán lại' })).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('FR-PAY-05: "Thanh toán lại" opens a new VNPay payment', async () => {
    const assign = vi.spyOn(browser, 'assign').mockImplementation(() => undefined)
    const order = online()
    const { user, store } = setup(`/tai-khoan/don-hang/${order.code}`, { orders: [order] })

    await user.click(await main().findByRole('button', { name: 'Thanh toán lại' }))

    await vi.waitFor(() => expect(assign).toHaveBeenCalled())
    expect(store.writes().map((r) => r.path)).toEqual([`/orders/${order.code}/payments`])
  })

  it('FR-PAY-05: a refused retry explains why', async () => {
    const order = online()
    const { user } = setup(`/tai-khoan/don-hang/${order.code}`, {
      orders: [order],
      override: (request) =>
        request.method === 'POST' ? problem(409, 'PAYMENT_NOT_ALLOWED') : undefined,
    })

    await user.click(await main().findByRole('button', { name: 'Thanh toán lại' }))

    expect(await main().findByRole('alert')).toHaveTextContent(/không thanh toán lại được/)
  })

  it('WEB-22: a cash-on-delivery order shows no online payment controls', async () => {
    const order = sampleOrder(8)
    setup(`/tai-khoan/don-hang/${order.code}`, { orders: [order] })

    await main().findByRole('heading', { name: `Đơn ${order.code}` })
    expect(main().queryByRole('button', { name: 'Thanh toán lại' })).not.toBeInTheDocument()
  })
})

describe('OrderDetailPage, cancelled orders and coming back', () => {
  const cancelled = () => sampleOrder(9, { paymentMethod: 'ONLINE', status: 'CANCELLED' })

  it('WEB-22: does not wait for VNPay on a cancelled order, nor draw an empty box', async () => {
    const order = cancelled()
    const { container } = setup(`/tai-khoan/don-hang/${order.code}?vnp_TxnRef=abc`, {
      orders: [order],
    })

    await main().findByRole('heading', { name: `Đơn ${order.code}` })

    expect(main().queryByText(/Đang chờ VNPay/)).not.toBeInTheDocument()
    expect(container.querySelector('main div.border:empty')).toBeNull()
  })

  it('WEB-22: tells a buyer whose order was cancelled while at VNPay that money comes back', async () => {
    const order = cancelled()
    setup(`/tai-khoan/don-hang/${order.code}?vnp_TxnRef=abc`, { orders: [order] })

    expect(await main().findByText(/Nếu bạn đã trả, Stride sẽ hoàn tiền/)).toBeInTheDocument()
  })

  it('WEB-22: a cancelled order with a suspected charge says it is being checked', async () => {
    const order = { ...cancelled(), paymentUnderReview: true }
    setup(`/tai-khoan/don-hang/${order.code}`, { orders: [order] })

    expect(await main().findByText(/VNPay đang kiểm tra lần trả này/)).toBeInTheDocument()
  })

  it('FR-PAY-05: the pay button works again after going back from VNPay', async () => {
    const assign = vi.spyOn(browser, 'assign').mockImplementation(() => undefined)
    const order = sampleOrder(7, {
      paymentMethod: 'ONLINE',
      paymentDueAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    })
    const { user } = setup(`/tai-khoan/don-hang/${order.code}`, { orders: [order] })
    await user.click(await main().findByRole('button', { name: 'Thanh toán lại' }))
    await vi.waitFor(() => expect(assign).toHaveBeenCalled())

    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))

    expect(await main().findByRole('button', { name: 'Thanh toán lại' })).toBeEnabled()
  })
})
