import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { fakeAdmin } from '@/testing/mocks/fake-admin.ts'
import { json, problem } from '@/testing/mocks/fake-http.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const code = {
  id: 'c1',
  code: 'SALE10',
  percent: 10,
  maxUses: 5,
  usedCount: 5,
  expiresAt: '2030-01-01T00:00:00.000Z',
  isActive: true,
}

describe('admin promo codes', () => {
  it('FR-ADM-11: lists codes with their state, creates one and turns one off', async () => {
    const server = fakeAdmin({
      override: ({ method, path }) => {
        if (!path.startsWith('/admin/promo-codes')) return undefined
        if (method === 'POST') return problem(409, 'PROMO_CODE_TAKEN')
        if (method === 'PATCH') return json({ ...code, isActive: false })
        return json({ data: [code], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } })
      },
    })
    renderApp('/admin/ma-giam-gia')
    const ui = userEvent.setup()

    expect(await screen.findByText('Hết lượt')).toBeInTheDocument()
    await ui.click(screen.getByRole('button', { name: 'Thêm mã' }))
    await ui.type(screen.getByLabelText('Mã'), 'sale10')
    await ui.type(screen.getByLabelText('Giảm (%)'), '10')
    await ui.type(screen.getByLabelText('Số lượt'), '5')
    await ui.type(screen.getByLabelText('Hết hạn sau ngày'), '2030-01-01')
    await ui.click(screen.getByRole('button', { name: 'Tạo mã' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    await ui.click(screen.getByRole('button', { name: 'Đóng' }))
    await ui.click(screen.getByRole('button', { name: 'Tắt mã SALE10' }))

    await vi.waitFor(() => expect(server.writes()).toHaveLength(2))
    expect(server.writes().map((w) => w.body)).toEqual([
      { code: 'SALE10', percent: 10, maxUses: 5, expiresAt: '2030-01-01T23:59:59+07:00' },
      { isActive: false },
    ])
  })
})
