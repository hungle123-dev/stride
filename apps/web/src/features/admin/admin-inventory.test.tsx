import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../shared/api-client.ts'
import { fakeAdmin, sampleColorway, sampleProduct } from '../../test/fake-admin.ts'
import { renderApp } from '../../test/render.tsx'

afterEach(() => {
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
              { id: 'k1', size: '42', stock: 5, version: 0 },
              { id: 'k2', size: '43', stock: 1, version: 4 },
            ],
          }),
          sampleColorway(2, {
            name: 'Xám',
            isActive: false,
            skus: [{ id: 'k3', size: '44', stock: 0, version: 0 }],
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
    expect(input).toHaveValue(2)
    expect(input).toHaveAttribute('aria-invalid', 'true')

    await setStockTo('Tồn size 42', '9')
    expect(await screen.findByText('Đã lưu.')).toBeInTheDocument()
    expect(server.writes().at(-1)?.body).toEqual({ stock: 9, version: 1 })
  })

  it('FR-ADM-04: lists selling sizes at or below the threshold, least first', async () => {
    withSizes()
    renderApp('/admin/ton-kho')

    const [, first] = await screen.findAllByRole('row')
    // Phối màu đang ẩn không có trong danh sách
    expect(sizeColumn()).toEqual(['43'])
    expect(within(first!).getByRole('link', { name: 'Giày chạy Stride' })).toHaveAttribute(
      'href',
      '/admin/san-pham/p1',
    )

    const ui = userEvent.setup()
    const threshold = screen.getByLabelText('Tồn từ bao nhiêu trở xuống')
    await ui.clear(threshold)
    await ui.type(threshold, '5')
    await ui.click(screen.getByRole('button', { name: 'Xem' }))
    await vi.waitFor(() => expect(sizeColumn()).toEqual(['43', '42']))
  })
})
