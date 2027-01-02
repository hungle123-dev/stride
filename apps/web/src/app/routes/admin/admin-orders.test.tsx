import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { sampleAdminOrder } from '@/testing/mocks/fake-admin-orders.ts'
import { fakeAdmin } from '@/testing/mocks/fake-admin.ts'
import { json, problem } from '@/testing/mocks/fake-http.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const pending = sampleAdminOrder(1)
const confirmed = sampleAdminOrder(2, { status: 'CONFIRMED' })

describe('admin orders', () => {
  it('FR-ADM-05: reads the filters from the URL and puts new ones back on it', async () => {
    const server = fakeAdmin({ orders: [pending, confirmed] })
    renderApp('/admin/don-hang?status=CONFIRMED')
    const ui = userEvent.setup()

    expect(await screen.findByRole('link', { name: confirmed.code })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: pending.code })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Đã xác nhận' })).toHaveAttribute(
      'aria-current',
      'true',
    )

    await ui.click(screen.getByRole('link', { name: 'Tất cả' }))
    await ui.click(screen.getByRole('button', { name: 'Ngày đặt' }))
    await ui.type(screen.getByLabelText('Từ ngày'), '2026-12-01')
    await ui.type(screen.getByLabelText('Đến ngày'), '2026-12-05')
    await ui.click(screen.getByRole('button', { name: 'Áp dụng' }))
    await ui.type(screen.getByLabelText('Mã đơn, tên hoặc email'), 'khach1')
    await ui.click(screen.getByRole('button', { name: 'Tìm' }))

    expect(await screen.findByRole('link', { name: pending.code })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: confirmed.code })).not.toBeInTheDocument()
    expect(server.requests.at(-1)?.path).toBe(
      '/admin/orders?page=1&limit=20&from=2026-12-01&to=2026-12-05&q=khach1',
    )
  })

  it('FR-ADM-06: confirms the selected pending orders in one go', async () => {
    const second = sampleAdminOrder(7)
    const server = fakeAdmin({ orders: [pending, second, confirmed] })
    renderApp('/admin/don-hang')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('checkbox', { name: `Chọn đơn ${pending.code}` }))
    await ui.click(screen.getByRole('checkbox', { name: `Chọn đơn ${second.code}` }))
    await ui.click(screen.getByRole('button', { name: 'Xác nhận 2 đơn' }))

    expect(await screen.findByText('Đã xác nhận 2 đơn.')).toBeInTheDocument()
    expect(server.writes().map((w) => w.body)).toEqual([
      { to: 'CONFIRMED', version: 0 },
      { to: 'CONFIRMED', version: 0 },
    ])
  })

  it('BR-17: shows how each order is paid and filters the cancelled ones that need a refund', async () => {
    const refund = sampleAdminOrder(3, {
      status: 'CANCELLED',
      paymentMethod: 'ONLINE',
      paymentStatus: 'PAID',
    })
    const waiting = sampleAdminOrder(4, { paymentMethod: 'ONLINE' })
    const server = fakeAdmin({ orders: [pending, waiting, refund] })
    renderApp('/admin/don-hang')
    const ui = userEvent.setup()

    expect(await screen.findByText('Khách chưa trả online')).toBeInTheDocument()
    expect(
      screen.queryByRole('checkbox', { name: 'Chọn đơn ' + waiting.code }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Đã thu tiền, cần hoàn tiền')).toBeInTheDocument()
    await ui.click(screen.getByRole('link', { name: 'Cần hoàn tiền · 1' }))

    await vi.waitFor(() =>
      expect(screen.queryByRole('link', { name: waiting.code })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('link', { name: refund.code })).toBeInTheDocument()
    expect(server.requests.at(-1)?.path).toBe('/admin/orders?page=1&limit=20&needsRefund=true')
  })

  it('BR-18: an unpaid online order cannot be confirmed and says the customer has not paid', async () => {
    const unpaid = sampleAdminOrder(5, {
      paymentMethod: 'ONLINE',
      allowedTransitions: ['CANCELLED'],
    })
    fakeAdmin({ orders: [unpaid] })
    renderApp(`/admin/don-hang/${unpaid.code}`)

    expect(await screen.findByText('Khách chưa trả online')).toBeInTheDocument()
    expect(screen.getByText(/Thanh toán online qua VNPay/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Xác nhận đơn' })).not.toBeInTheDocument()
  })

  it('FR-ADM-06: shows only the allowed steps and confirms a pending order', async () => {
    const server = fakeAdmin({ orders: [pending] })
    renderApp(`/admin/don-hang/${pending.code}`)
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Xác nhận đơn' }))

    expect(await screen.findByText('Đã chuyển sang "Đã xác nhận".')).toBeInTheDocument()
    expect(server.writes().map((w) => w.body)).toEqual([{ to: 'CONFIRMED', version: 0 }])
    expect(screen.getByRole('button', { name: 'Giao cho vận chuyển' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Xác nhận đơn' })).not.toBeInTheDocument()
  })

  it('FR-ADM-06: needs a reason to cancel a confirmed order', async () => {
    const server = fakeAdmin({ orders: [confirmed] })
    renderApp(`/admin/don-hang/${confirmed.code}`)
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Huỷ đơn' }))
    await ui.click(screen.getByRole('button', { name: 'Xác nhận huỷ' }))
    const reason = screen.getByLabelText('Lý do huỷ (bắt buộc)')
    expect(reason).toHaveAccessibleDescription('Nhập lý do huỷ đơn.')
    expect(server.writes()).toEqual([])

    await ui.type(reason, 'Khách gọi báo đổi ý')
    await ui.click(screen.getByRole('button', { name: 'Xác nhận huỷ' }))

    expect(await screen.findByText(/không còn thao tác nào/)).toBeInTheDocument()
    // Bước cuối vẫn báo đã chuyển, dù không còn nút nào
    expect(screen.getByText('Đã chuyển sang "Đã huỷ".')).toBeInTheDocument()
    expect(server.writes().map((w) => w.body)).toEqual([
      { to: 'CANCELLED', reason: 'Khách gọi báo đổi ý', version: 0 },
    ])
    const history = screen.getByRole('list', { name: 'Lịch sử trạng thái' })
    expect(within(history).getByText('Lý do: Khách gọi báo đổi ý')).toBeInTheDocument()
  })

  it('FR-ADM-07: reloads the order and says so when someone else moved it first', async () => {
    const server = fakeAdmin({ orders: [pending] })
    renderApp(`/admin/don-hang/${pending.code}`)
    const ui = userEvent.setup()
    const confirm = await screen.findByRole('button', { name: 'Xác nhận đơn' })
    server.moveOrder(pending.code, 'CONFIRMED')

    await ui.click(confirm)

    expect(await screen.findByRole('alert')).toHaveTextContent(/Đã tải lại đơn/)
    // Trang đã có trạng thái thật: bước tiếp theo gửi đúng `version` mới
    await ui.click(await screen.findByRole('button', { name: 'Giao cho vận chuyển' }))
    await ui.selectOptions(screen.getByLabelText('Hãng vận chuyển'), 'GHN')
    await ui.type(screen.getByLabelText('Mã vận đơn'), 'GHN1')
    await ui.click(screen.getByRole('button', { name: 'Xác nhận giao' }))
    expect(await screen.findByText('Đã chuyển sang "Đang giao".')).toBeInTheDocument()
    expect(server.writes().map((w) => w.body)).toEqual([
      { to: 'CONFIRMED', version: 0 },
      { to: 'SHIPPING', version: 1, carrier: 'GHN', trackingCode: 'GHN1' },
    ])
  })
})

describe('admin order shipping', () => {
  const shipping = sampleAdminOrder(3, { status: 'SHIPPING', trackingCode: 'GHN1' })

  it('FR-ADM-06: records a failed delivery with a reason', async () => {
    const server = fakeAdmin({ orders: [shipping] })
    renderApp(`/admin/don-hang/${shipping.code}`)
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Giao thất bại' }))
    await ui.type(screen.getByLabelText('Lý do huỷ (bắt buộc)'), 'Khách không nhận')
    // Mặc định là hàng đã về kho; thất lạc thì bỏ tích để không cộng lại
    await ui.click(screen.getByRole('checkbox', { name: /Hàng đã về kho/ }))
    await ui.click(screen.getByRole('button', { name: 'Xác nhận huỷ' }))

    expect(await screen.findByText('Đã chuyển sang "Đã huỷ".')).toBeInTheDocument()
    expect(server.writes().map((w) => w.body)).toEqual([
      { to: 'CANCELLED', reason: 'Khách không nhận', restock: false, version: 0 },
    ])
  })

  it('FR-ADM-18: corrects a mistyped tracking code', async () => {
    const server = fakeAdmin({ orders: [shipping] })
    renderApp(`/admin/don-hang/${shipping.code}`)
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Sửa mã' }))
    await ui.clear(screen.getByLabelText('Mã vận đơn'))
    await ui.type(screen.getByLabelText('Mã vận đơn'), 'GHN2')
    await ui.click(screen.getByRole('button', { name: 'Lưu mã' }))

    expect(await screen.findByText('GHN2')).toBeInTheDocument()
    expect(server.writes().map((w) => w.body)).toEqual([{ trackingCode: 'GHN2', version: 0 }])
  })
})

describe('admin overview', () => {
  it('FR-ADM-08: shows sales, the work queue and switches the measure', async () => {
    fakeAdmin()
    renderApp('/admin')
    const ui = userEvent.setup()

    expect(await screen.findByRole('link', { name: /Xác nhận đơn/ })).toHaveTextContent('2')
    expect(screen.getByRole('list', { name: 'Doanh số đã giao theo ngày' })).toBeInTheDocument()
    await ui.click(screen.getByRole('button', { name: 'Số đơn đã giao' }))
    expect(screen.getByRole('list', { name: 'Số đơn đã giao theo ngày' })).toBeInTheDocument()
    await ui.click(screen.getByRole('button', { name: 'Đơn đặt' }))
    expect(screen.getByText('Bao gồm cả đơn đã hủy')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Đơn đặt theo ngày' })).toBeInTheDocument()
  })
})

describe('admin overview when a list fails', () => {
  it('FR-ADM-05: says the latest orders could not be loaded instead of showing none', async () => {
    fakeAdmin({
      override: ({ path }) =>
        path.startsWith('/admin/orders') ? problem(500, 'INTERNAL_ERROR') : undefined,
    })
    renderApp('/admin')

    expect(await screen.findByText(/Không tải được đơn mới nhất/)).toBeInTheDocument()
  })
})

describe('admin refunds', () => {
  const owed = () => sampleAdminOrder(6, { status: 'CANCELLED', paymentStatus: 'PAID' })

  it('BR-27: records a refund after confirming, showing the gateway transaction', async () => {
    const order = owed()
    const server = fakeAdmin({ orders: [order] })
    renderApp(`/admin/don-hang/${order.code}`)
    const ui = userEvent.setup()

    expect(await screen.findByText(/14700006/)).toBeInTheDocument()
    await ui.click(screen.getByRole('button', { name: 'Ghi nhận đã hoàn' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận đã hoàn' }))

    expect(await screen.findByText(/Đã hoàn lúc/)).toBeInTheDocument()
    expect(screen.getByText('Đã hoàn tiền')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ghi nhận đã hoàn' })).not.toBeInTheDocument()
    expect(server.writes().map((r) => r.path)).toEqual([
      `/admin/orders/${order.code}/payments/pay-6/refund`,
    ])
  })

  it('BR-27: says so when the refund cannot be recorded', async () => {
    const order = owed()
    fakeAdmin({
      orders: [order],
      override: ({ path }) =>
        path.endsWith('/refund') ? problem(409, 'REFUND_NOT_ALLOWED') : undefined,
    })
    renderApp(`/admin/don-hang/${order.code}`)

    await userEvent.click(await screen.findByRole('button', { name: 'Ghi nhận đã hoàn' }))
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận đã hoàn' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('đã được ghi nhận')
  })

  it('FR-ADM-06: keeps the result of a bulk confirm when the tab runs out of orders', async () => {
    let confirmedAll = false
    fakeAdmin({
      orders: [pending],
      override: ({ method, path }) => {
        if (method === 'POST' && path.startsWith('/admin/orders')) confirmedAll = true
        return confirmedAll && method === 'GET' && path.startsWith('/admin/orders?')
          ? json({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } })
          : undefined
      },
    })
    renderApp('/admin/don-hang')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('checkbox', { name: `Chọn đơn ${pending.code}` }))
    await ui.click(screen.getByRole('button', { name: 'Xác nhận 1 đơn' }))

    expect(await screen.findByText('Chưa có đơn nào')).toBeInTheDocument()
    expect(screen.getByText('Đã xác nhận 1 đơn.')).toBeInTheDocument()
  })
})

describe('charges VNPay suspects', () => {
  const suspect = sampleAdminOrder(8, {
    paymentMethod: 'ONLINE',
    suspectPayments: [{ id: 'pay-8', amount: 500_000, createdAt: '2026-12-24T03:00:00.000Z' }],
  })

  it('FR-PAY-09: lists only the orders waiting to be checked', async () => {
    const server = fakeAdmin({ orders: [pending, suspect] })
    renderApp('/admin/don-hang?underReview=true')

    expect(await screen.findByRole('link', { name: suspect.code })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: pending.code })).not.toBeInTheDocument()
    expect(screen.getByText('VNPay nghi ngờ, chờ kiểm')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Chờ kiểm giao dịch · 1' })).toBeInTheDocument()
    expect(server.requests.some(({ path }) => path.includes('underReview=true'))).toBe(true)
  })

  it('FR-PAY-09: records the charge only with a transaction number', async () => {
    const server = fakeAdmin({ orders: [suspect] })
    renderApp(`/admin/don-hang/${suspect.code}`)
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'VNPay đã thu' }))
    expect(screen.getByText('Nhập mã giao dịch, chỉ gồm chữ số.')).toBeInTheDocument()
    await ui.type(screen.getByLabelText('Mã giao dịch VNPay'), '14700009')
    await ui.click(screen.getByRole('button', { name: 'VNPay đã thu' }))
    await ui.click(await screen.findByRole('button', { name: 'Ghi kết quả' }))

    expect(await screen.findByText('Đã thu tiền')).toBeInTheDocument()
    expect(server.requests.find(({ path }) => path.endsWith('/review'))?.body).toEqual({
      charged: true,
      transactionNo: '14700009',
    })
  })
})
