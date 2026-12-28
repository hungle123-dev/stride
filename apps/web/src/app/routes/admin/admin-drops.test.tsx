import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { fakeAdmin, sampleColorway, sampleProduct } from '@/testing/mocks/fake-admin.ts'
import { json } from '@/testing/mocks/fake-http.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const DROP = {
  id: 'd1',
  opensAt: '2030-01-01T02:00:00.000Z',
  endsAt: '2030-01-02T02:00:00.000Z',
  colorway: { id: 'cw1', name: 'Đen', styleCode: 'ST-1', productName: 'Pace Run' },
  stock: 100,
  orderCount: 0,
}

function server() {
  return fakeAdmin({
    override: ({ method, path }) => {
      if (!path.startsWith('/admin/drops')) return undefined
      return method === 'GET' ? json({ data: [DROP] }) : json(DROP)
    },
  })
}

describe('admin drops', () => {
  it('FR-DROP-01: changes only the closing time, in Vietnam time', async () => {
    const api = server()
    renderApp('/admin/mo-ban')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Đổi giờ đợt ST-1' }))
    const ends = screen.getByLabelText('Giờ đóng (giờ Việt Nam)')
    expect(ends).toHaveValue('2030-01-02T09:00')
    await ui.clear(ends)
    await ui.type(ends, '2030-01-03T09:00')
    await ui.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    await vi.waitFor(() => expect(api.writes()).toHaveLength(1))
    expect(api.writes()[0]?.body).toEqual({ endsAt: '2030-01-03T09:00:00+07:00' })
  })

  it('FR-DROP-01: deletes a drop that has not opened after asking', async () => {
    const api = server()
    renderApp('/admin/mo-ban')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Xoá đợt ST-1' }))
    await ui.click(screen.getByRole('button', { name: 'Xoá đợt' }))

    await vi.waitFor(() => expect(api.writes()).toHaveLength(1))
    expect(api.writes()[0]?.path).toBe('/admin/drops/d1')
  })

  it('FR-DROP-01: saving without a change just closes the panel', async () => {
    const api = server()
    renderApp('/admin/mo-ban')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Đổi giờ đợt ST-1' }))
    await ui.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    await vi.waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).not.toBeInTheDocument(),
    )
    expect(api.writes()).toEqual([])
  })

  it('FR-DROP-01: a new search clears the chosen product, and Enter creates nothing', async () => {
    const api = fakeAdmin({
      products: [sampleProduct(1, { colorways: [sampleColorway(1)] })],
      override: ({ path }) => (path.startsWith('/admin/drops') ? json({ data: [] }) : undefined),
    })
    renderApp('/admin/mo-ban')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: /Tạo đợt/ }))
    await screen.findByRole('option', { name: sampleProduct(1).name })
    await ui.selectOptions(screen.getByLabelText('Sản phẩm'), 'p1')
    await screen.findByRole('option', { name: /TST-001/ })
    await ui.type(screen.getByLabelText('Tìm sản phẩm'), 'x{Enter}')

    expect(screen.getByLabelText('Sản phẩm')).toHaveValue('')
    expect(screen.queryByRole('option', { name: /TST-001/ })).not.toBeInTheDocument()
    expect(api.writes()).toEqual([])
  })
})
