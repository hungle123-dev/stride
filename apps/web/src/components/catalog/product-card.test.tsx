import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { ProductCard as ProductCardData } from '../../api/products.ts'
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
  badges: ['NEW', 'SALE'],
  isSoldOut: false,
}

const renderCard = (data: ProductCardData) =>
  render(
    <MemoryRouter>
      <ProductCard card={data} />
    </MemoryRouter>,
  )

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
    expect(screen.getByText('-20%')).toBeInTheDocument()
    expect(screen.getByText(/3 màu/)).toBeInTheDocument()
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
})
