import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../../shared/api-client.ts'
import { fakeAdmin, sampleProduct } from '../../test/fake-admin.ts'
import { renderApp } from '../../test/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

describe('admin product list', () => {
  it('FR-ADM-01: lists hidden products too, and searches by name or slug', async () => {
    fakeAdmin({
      products: [
        sampleProduct(1, { name: 'Pegasus 41' }),
        sampleProduct(2, { name: 'Air Max', isActive: false }),
      ],
    })
    const { router } = renderApp('/admin/san-pham')
    const ui = userEvent.setup()

    const hiddenRow = (await screen.findByRole('link', { name: 'Air Max' })).closest('tr')
    expect(within(hiddenRow as HTMLElement).getByText('Đang ẩn')).toBeInTheDocument()

    await ui.type(screen.getByRole('searchbox', { name: 'Tìm theo tên hoặc slug' }), 'pegasus')
    await ui.click(screen.getByRole('button', { name: 'Tìm' }))

    expect(router.state.location.search).toBe('?q=pegasus')
    expect(await screen.findByRole('link', { name: 'Pegasus 41' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Air Max' })).not.toBeInTheDocument()
  })
})

describe('admin product form', () => {
  it('FR-ADM-01: creates a product, suggesting the slug from the name', async () => {
    const server = fakeAdmin()
    const { router } = renderApp('/admin/san-pham/moi')
    const ui = userEvent.setup()

    await ui.type(await screen.findByLabelText('Tên sản phẩm'), 'Giày Chạy Đêm')
    expect(screen.getByLabelText('Slug')).toHaveValue('giay-chay-dem')
    await ui.selectOptions(screen.getByLabelText('Danh mục'), 'giay-chay-bo')
    await ui.click(screen.getByRole('checkbox', { name: 'Chạy bộ' }))
    await ui.click(screen.getByRole('button', { name: 'Tạo sản phẩm' }))

    expect(await screen.findByRole('heading', { name: 'Giày Chạy Đêm' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/admin/san-pham/p1')
    expect(server.writes()[0]).toMatchObject({
      method: 'POST',
      path: '/admin/products',
      body: {
        name: 'Giày Chạy Đêm',
        slug: 'giay-chay-dem',
        category: 'giay-chay-bo',
        sports: ['chay-bo'],
        isActive: true,
      },
    })
  })

  it('FR-ADM-02: shows SLUG_TAKEN under the slug field', async () => {
    fakeAdmin({ products: [sampleProduct(1, { slug: 'da-co' })] })
    renderApp('/admin/san-pham/moi')
    const ui = userEvent.setup()

    await ui.type(await screen.findByLabelText('Tên sản phẩm'), 'Da có')
    await ui.selectOptions(screen.getByLabelText('Danh mục'), 'giay')
    await ui.click(screen.getByRole('button', { name: 'Tạo sản phẩm' }))

    expect(await screen.findByText('Slug này đã có sản phẩm khác dùng.')).toBeInTheDocument()
    expect(screen.getByLabelText('Slug')).toHaveAttribute('aria-invalid', 'true')
  })

  it('FR-ADM-01: hides a product from the shop by unticking "Đang bán"', async () => {
    const server = fakeAdmin({ products: [sampleProduct(1, { name: 'Pegasus 41' })] })
    renderApp('/admin/san-pham/p1')
    const ui = userEvent.setup()

    await ui.click(
      await screen.findByRole('checkbox', { name: 'Đang bán (bỏ chọn để ẩn với khách)' }),
    )
    await ui.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    expect(await screen.findByText('Đã lưu.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Pegasus 41/ })).toHaveTextContent('Đang ẩn')
    expect(server.writes()[0]).toMatchObject({
      method: 'PATCH',
      path: '/admin/products/p1',
      body: { isActive: false, slug: 'san-pham-1' },
    })
  })
})
