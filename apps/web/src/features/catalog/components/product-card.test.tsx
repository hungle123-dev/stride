import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeStore } from '@/testing/mocks/fake-store.ts'
import type { ProductCardData } from '@/types/api.ts'
import { ProductCard } from './product-card.tsx'

const card: ProductCardData = {
  productSlug: 'stride-pace-men',
  styleCode: 'SP-001',
  name: 'Stride Pace',
  colorwayName: 'Đen/Trắng',
  subtitle: 'Chạy bộ · Nam',
  image: { url: 'https://x.test/1.png', alt: 'Giày Stride Pace màu đen' },
  price: 3_290_000,
  salePrice: 2_632_000,
  discountPercent: 20,
  colorwayCount: 3,
  colorways: [
    {
      styleCode: 'SP-001',
      colorwayName: 'Đen/Trắng',
      image: null,
      price: 3290000,
      salePrice: 2632000,
      discountPercent: 20,
      badges: ['NEW', 'SALE'],
      isSoldOut: false,
    },
    {
      styleCode: 'SP-002',
      colorwayName: 'Đỏ',
      price: 1990000,
      salePrice: null,
      discountPercent: null,
      badges: ['SOLD_OUT'],
      isSoldOut: true,
      image: { url: 'https://x.test/2.png', alt: 'Màu đỏ' },
    },
  ],
  badges: ['NEW', 'SALE'],
  isSoldOut: false,
  rating: null,
}

afterEach(() => {
  vi.restoreAllMocks()
})

// Thẻ có nút tim (WEB-24), nút tim hỏi phiên đăng nhập: chưa đăng nhập thì không gọi gì thêm
const renderCard = (data: ProductCardData) => {
  fakeStore({ signedIn: false })
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ProductCard card={data} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('ProductCard', () => {
  it('FR-CAT-09: shows badges, the sale price, the crossed-out price and the discount', () => {
    renderCard(card)

    expect(screen.getByRole('link', { name: 'Stride Pace' })).toHaveAttribute(
      'href',
      '/san-pham/stride-pace-men?mau=SP-001',
    )
    expect(screen.getByRole('img', { name: 'Giày Stride Pace màu đen' })).toBeInTheDocument()
    expect(screen.getByText('Mới')).toBeInTheDocument()
    expect(screen.getByText('Sale')).toBeInTheDocument()
    expect(screen.getByText(/2\.632\.000/)).toBeInTheDocument()
    expect(screen.getByText(/3\.290\.000/).closest('s')).not.toBeNull()
    expect(screen.getByText('Giảm 20%')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xem màu Đen/Trắng' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('FR-CAT-09: shows the sold-out badge and a single price without sale', () => {
    renderCard({
      ...card,
      salePrice: null,
      discountPercent: null,
      badges: ['SOLD_OUT'],
      isSoldOut: true,
    })

    expect(screen.getByText('Hết hàng')).toBeInTheDocument()
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
  })

  it('FR-CAT-09: switches image, label, price, availability and link as a single variant', () => {
    renderCard(card)
    fireEvent.click(screen.getByRole('button', { name: 'Xem màu Đỏ' }))
    expect(screen.getByText('Chạy bộ · Nam · Đỏ')).toBeInTheDocument()
    expect(screen.getByText('Hết hàng')).toBeInTheDocument()
    expect(screen.getByRole('link')).toHaveAttribute('href', '/san-pham/stride-pace-men?mau=SP-002')
    expect(screen.getByRole('img', { name: 'Màu đỏ' })).toBeInTheDocument()
    expect(screen.getByText(/1\.990\.000/)).toBeInTheDocument()
    expect(screen.queryByText('Sale')).toBeNull()
    expect(screen.queryByText('Mới')).toBeNull()
  })

  it('FR-REV-03: shows the rating when the product has reviews, nothing otherwise', () => {
    const { unmount } = renderCard({ ...card, rating: { average: 4.3, count: 12 } })
    expect(screen.getByText('4,3 trên 5 sao, 12 đánh giá')).toBeInTheDocument()
    unmount()

    renderCard(card)
    expect(screen.queryByText(/trên 5 sao/)).toBeNull()
  })
})
