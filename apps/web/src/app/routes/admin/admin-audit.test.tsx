import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { ADMIN_USER } from '@/testing/mocks/fake-admin.ts'
import { fakeApi } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'

const LOG = {
  id: 'a1',
  action: 'colorway.update',
  targetId: 'cw1',
  targetLabel: 'STD-001',
  before: { price: 500_000, status: 'REQUESTED', name: 'Đỏ' },
  after: { price: 600_000, status: 'REJECTED', name: 'Đỏ' },
  createdAt: '2026-12-25T03:00:00.000Z',
  actor: { fullName: 'Lê Quản Trị', email: 'qt@stride.local' },
}
const page = { data: [LOG], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } }

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

describe('admin audit log', () => {
  it('FR-ADM-13: shows who changed what and filters by kind', async () => {
    fakeApi({
      '/auth/refresh': { accessToken: 'token', user: ADMIN_USER },
      '/admin/audit-logs': page,
    })
    const { router } = renderApp('/admin/nhat-ky')
    const ui = userEvent.setup()

    const row = await screen.findByRole('row', { name: /STD-001/ })
    expect(within(row).getByText('Sửa phối màu')).toBeInTheDocument()
    expect(within(row).getByText(/^Giá: 500\.000.* → 600\.000/)).toBeInTheDocument()

    expect(within(row).getByText('Trạng thái: Chờ duyệt → Từ chối')).toBeInTheDocument()

    // Trường gửi lại mà không đổi thì không kể
    expect(within(row).queryByText(/^Tên/)).not.toBeInTheDocument()

    await ui.selectOptions(screen.getByLabelText('Loại'), 'colorway')
    await ui.click(screen.getByRole('button', { name: 'Tìm' }))
    expect(router.state.location.search).toBe('?target=colorway')
  })
})
