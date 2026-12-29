import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { OrderReturns } from '@/features/orders/api/returns-api.ts'
import { setSession } from '@/lib/api-client.ts'
import { json } from '@/testing/mocks/fake-http.ts'
import { fakeStore, sampleOrder } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const order = sampleOrder(1, { status: 'DELIVERED' })
const skuId = order.items[0]!.skuId
const PATH = `/orders/${order.code}/returns`

describe('order returns', () => {
  it('FR-RET-01: sends the chosen quantity and reason, then shows the request', async () => {
    let returns: OrderReturns = {
      returnableUntil: '2027-01-20T03:00:00.000Z',
      returnable: [{ skuId, quantity: 1 }],
      requests: [],
    }
    const store = fakeStore({
      orders: [order],
      override: ({ method, path }) => {
        if (path !== PATH) return undefined
        if (method === 'POST') {
          const request = {
            id: 'r1',
            status: 'REQUESTED' as const,
            reason: 'Chật quá',
            note: null,
            refundAmount: 900_000,
            createdAt: '2026-12-25T03:00:00.000Z',
            items: [{ skuId, quantity: 1 }],
          }
          returns = { returnableUntil: null, returnable: [], requests: [request] }
        }
        return json(returns)
      },
    })
    renderApp(`/tai-khoan/don-hang/${order.code}`)
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Yêu cầu trả hàng' }))
    await ui.type(screen.getByLabelText('Lý do'), 'Chật quá')
    // BR-28: đơn mẫu trả COD nên phải cho tài khoản
    await ui.type(screen.getByLabelText('Ngân hàng'), 'Vietcombank')
    await ui.type(screen.getByLabelText('Số tài khoản'), '0123456789')
    await ui.type(screen.getByLabelText('Chủ tài khoản'), 'NGUYEN AN')
    await ui.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Chọn số lượng')

    await ui.selectOptions(screen.getByLabelText(/^Số lượng trả/), '1')
    await ui.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }))

    const list = await screen.findByRole('list', { name: 'Yêu cầu trả hàng' })
    expect(within(list).getByText('Chờ duyệt')).toBeInTheDocument()
    expect(store.writes().at(-1)?.body).toEqual({
      reason: 'Chật quá',
      items: [{ skuId, quantity: 1 }],
      bankAccount: { bank: 'Vietcombank', number: '0123456789', holder: 'NGUYEN AN' },
    })
  })
})
