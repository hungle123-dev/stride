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
  perUserLimit: null,
  expiresAt: '2030-01-01T00:00:00.000Z',
  isActive: true,
}

describe('admin promo codes', () => {
  it('FR-ADM-11: edits uses without moving an unchanged expiry', async () => {
    const server = fakeAdmin({
      override: ({ method, path }) => {
        if (!path.startsWith('/admin/promo-codes')) return undefined
        if (method === 'PATCH') return json(code)
        return json({ data: [code], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } })
      },
    })
    renderApp('/admin/ma-giam-gia')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Sửa mã SALE10' }))
    await ui.clear(screen.getByLabelText('Số lượt'))
    await ui.type(screen.getByLabelText('Số lượt'), '20')
    await ui.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    await vi.waitFor(() => expect(server.writes()).toHaveLength(1))
    expect(server.writes()[0]?.body).toEqual({ percent: 10, maxUses: 20 })
  })

  it('FR-ADM-11: a page past the end goes back to the last page', async () => {
    fakeAdmin({
      override: ({ path }) =>
        path.startsWith('/admin/promo-codes')
          ? json({ data: [], meta: { page: 9, limit: 20, total: 1, totalPages: 1 } })
          : undefined,
    })
    const { router } = renderApp('/admin/ma-giam-gia?page=9')

    await vi.waitFor(() => expect(router.state.location.search).toBe(''))
  })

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
      {
        code: 'SALE10',
        percent: 10,
        maxUses: 5,
        perUserLimit: null,
        expiresAt: '2030-01-01T23:59:59+07:00',
      },
      { isActive: false },
    ])
  })
})
