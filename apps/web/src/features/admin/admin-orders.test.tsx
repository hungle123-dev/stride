import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../shared/api-client.ts'
import { sampleAdminOrder } from '../../test/fake-admin-orders.ts'
import { fakeAdmin } from '../../test/fake-admin.ts'
import { renderApp } from '../../test/render.tsx'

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
    expect(screen.getByLabelText('Trạng thái')).toHaveValue('CONFIRMED')

    await ui.selectOptions(screen.getByLabelText('Trạng thái'), '')
    await ui.type(screen.getByLabelText('Từ ngày'), '2026-12-01')
    await ui.type(screen.getByLabelText('Đến ngày'), '2026-12-05')
    await ui.type(screen.getByLabelText('Mã đơn hoặc email'), 'khach1')
    await ui.click(screen.getByRole('button', { name: 'Lọc' }))

    expect(await screen.findByRole('link', { name: pending.code })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: confirmed.code })).not.toBeInTheDocument()
    expect(server.requests.at(-1)?.path).toBe(
      '/admin/orders?page=1&limit=20&from=2026-12-01&to=2026-12-05&q=khach1',
    )
  })
})
