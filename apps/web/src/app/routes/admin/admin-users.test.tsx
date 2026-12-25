import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { ADMIN_USER } from '@/testing/mocks/fake-admin.ts'
import { fakeApi } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'

const customer = {
  id: 'u1',
  email: 'an@example.com',
  fullName: 'Nguyễn An',
  role: 'CUSTOMER',
  isLocked: false,
  orderCount: 2,
  createdAt: '2026-12-25T03:00:00.000Z',
}
const self = { ...customer, ...ADMIN_USER, orderCount: 0 }
const page = { data: [customer, self], meta: { page: 1, limit: 20, total: 2, totalPages: 1 } }

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

describe('admin users', () => {
  it('FR-ADM-14: locks an account from its side panel, and never offers it for yourself', async () => {
    const api = fakeApi({
      '/auth/refresh': { accessToken: 'token', user: ADMIN_USER },
      '/admin/users': page,
      '/admin/users/u1': { ...customer, isLocked: true },
    })
    renderApp('/admin/khach-hang')
    const ui = userEvent.setup()

    const row = await screen.findByRole('row', { name: /an@example\.com/ })
    expect(within(row).getByRole('link', { name: '2 đơn' })).toHaveAttribute(
      'href',
      '/admin/don-hang?q=an%40example.com',
    )
    expect(
      screen.queryByRole('button', { name: `Sửa ${ADMIN_USER.email}` }),
    ).not.toBeInTheDocument()

    await ui.click(within(row).getByRole('button', { name: 'Sửa an@example.com' }))
    await ui.click(screen.getByRole('checkbox', { name: 'Khoá tài khoản' }))
    await ui.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    expect(await screen.findByText('Đã cập nhật an@example.com.')).toBeInTheDocument()
    expect(api).toHaveBeenCalledWith(
      expect.stringContaining('/admin/users/u1'),
      expect.objectContaining({ method: 'PATCH', body: '{"isLocked":true}' }),
    )
  })
})
