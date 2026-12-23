import { Prisma, type Gender } from '../generated/prisma/client.ts'
import { prisma } from '../utils/prisma.ts'
import { definedOnly, type Changes } from './transaction.repository.ts'

/** Slug sản phẩm đã có (UNIQUE `products.slug`); service đổi thành 409 `SLUG_TAKEN`. */
export class SlugTakenError extends Error {
  override name = 'SlugTakenError'
}

const SUMMARY_SELECT = {
  id: true,
  name: true,
  slug: true,
  gender: true,
  isActive: true,
  updatedAt: true,
  category: { select: { slug: true, name: true } },
  _count: { select: { colorways: true } },
} satisfies Prisma.ProductSelect

const DETAIL_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  gender: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { slug: true, name: true } },
  sports: { select: { sport: { select: { slug: true, name: true } } } },
  colorways: {
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      styleCode: true,
      name: true,
      colors: true,
      price: true,
      salePrice: true,
      isActive: true,
      position: true,
      images: { orderBy: { position: 'asc' }, select: { url: true, alt: true } },
      skus: {
        orderBy: { sizeOrder: 'asc' },
        select: { id: true, size: true, stock: true, version: true },
      },
    },
  },
} satisfies Prisma.ProductSelect

export type AdminProductSummaryRow = Prisma.ProductGetPayload<{ select: typeof SUMMARY_SELECT }>
export type AdminProductDetailRow = Prisma.ProductGetPayload<{ select: typeof DETAIL_SELECT }>

export interface NewProduct {
  name: string
  slug: string
  description: string | null
  gender: Gender
  categoryId: string
  isActive: boolean
  sportIds: string[]
}

/** Trường nào có mới đổi; có `sportIds` thì thay cả danh sách môn. */
export type ProductChanges = Changes<NewProduct>

// Trang quản trị thấy cả sản phẩm ẩn (FR-ADM-01), nên không lọc theo is_active
function searchWhere(q: string | undefined): Prisma.ProductWhereInput {
  if (q === undefined || q === '') return {}
  return {
    OR: [
      { name: { contains: q, mode: 'insensitive' } },
      { slug: { contains: q, mode: 'insensitive' } },
    ],
  }
}

export function countAdminProducts(q: string | undefined): Promise<number> {
  return prisma.product.count({ where: searchWhere(q) })
}

export function findAdminProducts(
  q: string | undefined,
  page: { skip: number; take: number },
): Promise<AdminProductSummaryRow[]> {
  return prisma.product.findMany({
    where: searchWhere(q),
    select: SUMMARY_SELECT,
    // Hoà thì xếp theo id để phân trang không lặp hay sót dòng
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    ...page,
  })
}

export function findAdminProductById(id: string): Promise<AdminProductDetailRow | null> {
  return prisma.product.findUnique({ where: { id }, select: DETAIL_SELECT })
}

export async function insertProduct(data: NewProduct): Promise<string> {
  const { sportIds, ...product } = data
  return rethrowSlugTaken(async () => {
    const row = await prisma.product.create({
      data: { ...product, sports: { create: sportIds.map((sportId) => ({ sportId })) } },
      select: { id: true },
    })
    return row.id
  })
}

export async function updateProductById(id: string, data: ProductChanges): Promise<void> {
  const { sportIds, ...product } = data
  await rethrowSlugTaken(() =>
    prisma.product.update({
      where: { id },
      data: {
        ...definedOnly(product),
        ...(sportIds !== undefined && {
          sports: { deleteMany: {}, create: sportIds.map((sportId) => ({ sportId })) },
        }),
      },
      select: { id: true },
    }),
  )
}

async function rethrowSlugTaken<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write()
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new SlugTakenError('Product slug already exists')
    }
    throw error
  }
}
