import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminReturn } from '@/features/admin/api/admin-returns-api.ts'
import { setSession } from '@/lib/api-client.ts'
import { ADMIN_USER } from '@/testing/mocks/fake-admin.ts'
import { json, problem, readRequest, type Request } from '@/testing/mocks/fake-http.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const request: AdminReturn = {
  id: 'r1',
  status: 'REQUESTED',
  reason: 'Chật quá',
  note: null,
  refundAmount: 900_000,
  createdAt: '2026-12-25T03:00:00.000Z',
  orderCode: 'STR-261225-ABCDEF',
  customer: { email: 'khach@example.com', fullName: 'Nguyễn An' },
  items: [{ skuId: 's1', quantity: 1, name: 'Pace (Đen, size 42)' }],
  nextStatuses: ['APPROVED', 'REJECTED'],
  bankAccount: { bank: 'Vietcombank', number: '0123456789', holder: 'NGUYEN AN' },
}

describe('admin returns', () => {
  it('FR-RET-02: rejects a request with the reason the customer will read', async () => {
    const sent: Request[] = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const call = readRequest(input, init)
      if (call.path === '/auth/refresh') return json({ accessToken: 't', user: ADMIN_USER })
      if (call.method === 'POST') {
        sent.push(call)
        return json(request)
      }
      if (!call.path.startsWith('/admin/returns?')) return problem(404, 'NOT_FOUND')
      return json({ data: [request], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } })
    })
    renderApp('/admin/doi-tra')
    const ui = userEvent.setup()

    expect(await screen.findByText(/Vietcombank · 0123456789/)).toBeInTheDocument()
    await ui.click(await screen.findByRole('button', { name: /^Từ chối: đơn/ }))
    await ui.type(screen.getByLabelText('Lý do từ chối'), 'Đã qua sử dụng')
    await ui.click(screen.getByRole('button', { name: 'Xác nhận từ chối' }))

    expect(await screen.findByText(/^Đã cập nhật yêu cầu/)).toBeInTheDocument()
    expect(sent[0]).toMatchObject({
      path: '/admin/returns/r1/transitions',
      body: { to: 'REJECTED', note: 'Đã qua sử dụng' },
    })
  })
})
