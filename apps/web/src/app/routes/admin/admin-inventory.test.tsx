import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { fakeAdmin, sampleColorway, sampleProduct } from '@/testing/mocks/fake-admin.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  sessionStorage.clear()
  setSession(null)
  vi.restoreAllMocks()
})

const withSizes = () =>
  fakeAdmin({
    products: [
      sampleProduct(1, {
        name: 'Giày chạy Stride',
        colorways: [
          sampleColorway(1, {
            skus: [
              { id: 'k1', size: '42', stock: 5, version: 0, isActive: true },
              { id: 'k2', size: '43', stock: 1, version: 4, isActive: true },
            ],
          }),
          sampleColorway(2, {
            name: 'Xám',
            isActive: false,
            skus: [{ id: 'k3', size: '44', stock: 0, version: 0, isActive: true }],
          }),
        ],
      }),
    ],
  })

async function setStockTo(label: string, value: string) {
  const ui = userEvent.setup()
  const input = await screen.findByLabelText(label)
  await ui.clear(input)
  await ui.type(input, value)
  await ui.click(screen.getByRole('button', { name: `Lưu ${label.toLowerCase()}` }))
}

// Cột size của từng hàng dữ liệu, bỏ hàng tiêu đề
const sizeColumn = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[2]?.textContent)

describe('admin inventory', () => {
  it('FR-ADM-03: keeps edits across filters and clears the saved message when editing again', async () => {
    const server = withSizes()
    renderApp('/admin/ton-kho')
    const ui = userEvent.setup()
    const input = await screen.findByLabelText(/Tồn .* size 42/)
    await ui.clear(input)
    await ui.type(input, '17')
    await ui.selectOptions(screen.getByLabelText('Lọc theo tồn'), 'low')
    await vi.waitFor(() => expect(sizeColumn()).toEqual(['43']))
    await ui.selectOptions(screen.getByLabelText('Lọc theo tồn'), '')
    const restored = await screen.findByLabelText(/Tồn .* size 42/)
    expect(restored).toHaveValue('17')
    expect(server.writes()).toHaveLength(0)
    await ui.click(screen.getByRole('button', { name: /Lưu tồn .* size 42/ }))
    await screen.findByText('Đã lưu.')
    await ui.clear(await screen.findByLabelText(/Tồn .* size 42/))
    expect(screen.queryByText('Đã lưu.')).not.toBeInTheDocument()
    await ui.click(screen.getByRole('button', { name: /Bỏ thay đổi tồn .* size 42/ }))
    expect(screen.getByLabelText(/Tồn .* size 42/)).toHaveValue('17')
  })

  it('FR-ADM-03: blocks a restored draft when the server version changed while away', async () => {
    const server = withSizes()
    const first = renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()
    const input = await screen.findByLabelText('Tồn size 42')
    await ui.clear(input)
    await ui.type(input, '18')
    first.unmount()
    server.changeStock('k1', 2)

    renderApp('/admin/san-pham/p1')
    expect(await screen.findByText(/Tồn vừa đổi thành 2.*18/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu tồn size 42' })).toBeDisabled()
    expect(screen.getByLabelText('Tồn size 42')).toHaveValue('2')
    expect(server.writes()).toHaveLength(0)
  })

  it('FR-ADM-03: saves a size stock with the version shown, then the next version', async () => {
    const server = withSizes()
    renderApp('/admin/san-pham/p1')

    await setStockTo('Tồn size 42', '8')
    expect(await screen.findByText('Đã lưu.')).toBeInTheDocument()
    await setStockTo('Tồn size 42', '7')

    await vi.waitFor(() => expect(server.writes()).toHaveLength(2))
    expect(server.writes().map((w) => [w.method, w.path, w.body])).toEqual([
      ['PUT', '/admin/skus/k1/stock', { stock: 8, version: 0 }],
      ['PUT', '/admin/skus/k1/stock', { stock: 7, version: 1 }],
    ])
  })

  it('FR-ADM-03: shows the current stock when someone changed it first, and saves on retry', async () => {
    const server = withSizes()
    renderApp('/admin/san-pham/p1')
    const input = await screen.findByLabelText('Tồn size 42')
    // Một đơn vừa trừ kho sau khi trang đã tải
    server.changeStock('k1', 2)

    await setStockTo('Tồn size 42', '10')
    expect(await screen.findByText(/Tồn vừa đổi thành 2/)).toBeInTheDocument()
    expect(input).toHaveValue('2')
    expect(input).toHaveAttribute('aria-invalid', 'true')

    await setStockTo('Tồn size 42', '9')
    expect(await screen.findByText('Đã lưu.')).toBeInTheDocument()
    expect(server.writes().at(-1)?.body).toEqual({ stock: 9, version: 1 })
  })

  it('FR-ADM-04, FR-ADM-10: lists every size, narrows to low stock and searches', async () => {
    withSizes()
    renderApp('/admin/ton-kho')
    const ui = userEvent.setup()

    await screen.findByRole('table')
    expect(sizeColumn()).toEqual(['44', '43', '42'])
    expect(screen.getAllByRole('link', { name: 'Giày chạy Stride' })[0]).toHaveAttribute(
      'href',
      '/admin/san-pham/p1?mau=TST-002',
    )

    // Phối màu đang ẩn không tính là sắp hết
    await ui.selectOptions(screen.getByLabelText('Lọc theo tồn'), 'low')
    await vi.waitFor(() => expect(sizeColumn()).toEqual(['43']))

    await ui.selectOptions(screen.getByLabelText('Lọc theo tồn'), '')
    await ui.type(screen.getByLabelText('Tìm theo tên, màu hoặc mã phối màu'), 'xám{Enter}')
    await vi.waitFor(() => expect(sizeColumn()).toEqual(['44']))
  })
})
