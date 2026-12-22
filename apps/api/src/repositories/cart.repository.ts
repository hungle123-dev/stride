import { prisma } from '../utils/prisma.ts'

export interface CartLineRow {
  quantity: number
  sku: {
    id: string
    size: string
    stock: number
    colorway: {
      name: string
      styleCode: string
      price: number
      salePrice: number | null
      isActive: boolean
      images: { url: string; alt: string }[]
      product: { name: string; slug: string; isActive: boolean }
    }
  }
}

/** Các dòng trong giỏ của khách, dòng thêm trước đứng trước; chưa có giỏ thì rỗng. */
export async function findCartLines(userId: string): Promise<CartLineRow[]> {
  return prisma.cartItem.findMany({
    where: { cart: { userId } },
    orderBy: [{ createdAt: 'asc' }, { skuId: 'asc' }],
    select: {
      quantity: true,
      sku: {
        select: {
          id: true,
          size: true,
          stock: true,
          colorway: {
            select: {
              name: true,
              styleCode: true,
              price: true,
              salePrice: true,
              isActive: true,
              images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, alt: true } },
              product: { select: { name: true, slug: true, isActive: true } },
            },
          },
        },
      },
    },
  })
}
