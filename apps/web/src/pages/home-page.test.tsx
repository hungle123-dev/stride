import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi } from '../test/mock-api.ts'
import { renderApp } from '../test/render.tsx'

const main = () => within(screen.getByRole('main'))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('HomePage', () => {
  it('shows the category tree fetched through /api/v1/categories', async () => {
    const fetch = mockApi({
      '/categories': {
        data: [
          {
            id: '1',
            name: 'Giày',
            slug: 'giay',
            children: [{ id: '2', name: 'Chạy bộ', slug: 'giay-chay-bo', children: [] }],
          },
        ],
      },
    })

    renderApp('/')

    expect(await main().findByText('Chạy bộ')).toBeInTheDocument()
    expect(main().getByText('Giày')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/v1/categories', expect.anything())
  })

  it('shows the problem code and request id when the API answers an error', async () => {
    mockApi({
      '/categories': new Response(
        JSON.stringify({
          code: 'NOT_FOUND',
          title: 'Không tìm thấy',
          status: 404,
          requestId: 'req-1',
        }),
        { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
      ),
    })

    renderApp('/')

    const alert = await main().findByRole('alert')
    expect(alert).toHaveTextContent('NOT_FOUND')
    expect(alert).toHaveTextContent('req-1')
  })
})

describe('layout', () => {
  it('renders the header navigation and a 404 page for unknown URLs', async () => {
    mockApi({ '/categories': { data: [] }, '/sports': { data: [] } })

    renderApp('/khong-co')

    expect(screen.getByRole('navigation', { name: 'Danh mục chính' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Không tìm thấy trang' })).toBeInTheDocument()
  })
})
