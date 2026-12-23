import { Prisma, type ColorFamily } from '../generated/prisma/client.ts'
import { prisma } from '../utils/prisma.ts'
import { definedOnly, type Changes } from './transaction.repository.ts'

/** Mã style (UNIQUE `colorways.style_code`) hoặc size trong phối màu (UNIQUE `skus`) đã có. */
export class DuplicateCatalogError extends Error {
  override name = 'DuplicateCatalogError'
  readonly field: 'styleCode' | 'size'

  constructor(field: 'styleCode' | 'size') {
    super(`Duplicate ${field}`)
    this.field = field
  }
}

export interface ColorwayWrite {
  styleCode: string
  name: string
  colors: ColorFamily[]
  price: number
  salePrice: number | null
  releasedAt: Date
  isActive: boolean
  images: { url: string; alt: string }[]
}

export interface ColorwayForUpdate {
  productId: string
  price: number
  salePrice: number | null
}

export async function productExists(id: string): Promise<boolean> {
  return (await prisma.product.count({ where: { id } })) > 0
}

export function findColorwayForUpdate(id: string): Promise<ColorwayForUpdate | null> {
  return prisma.colorway.findUnique({
    where: { id },
    select: { productId: true, price: true, salePrice: true },
  })
}

/** Phối màu mới đứng cuối danh sách của sản phẩm. */
export async function nextColorwayPosition(productId: string): Promise<number> {
  const { _max } = await prisma.colorway.aggregate({
    where: { productId },
    _max: { position: true },
  })
  return (_max.position ?? -1) + 1
}

const imageRows = (images: ColorwayWrite['images']) =>
  images.map((image, position) => ({ ...image, position }))

export async function insertColorway(
  productId: string,
  position: number,
  { images, ...colorway }: ColorwayWrite,
): Promise<void> {
  await rethrowDuplicate('styleCode', () =>
    prisma.colorway.create({
      data: { ...colorway, productId, position, images: { create: imageRows(images) } },
      select: { id: true },
    }),
  )
}

/** Có `images` thì thay cả danh sách ảnh; cả lệnh là một transaction (nested write). */
export async function updateColorwayById(
  id: string,
  { images, ...changes }: Changes<ColorwayWrite>,
): Promise<void> {
  await rethrowDuplicate('styleCode', () =>
    prisma.colorway.update({
      where: { id },
      data: {
        ...definedOnly(changes),
        ...(images !== undefined && { images: { deleteMany: {}, create: imageRows(images) } }),
      },
      select: { id: true },
    }),
  )
}

export async function insertSku(
  colorwayId: string,
  sku: { size: string; sizeOrder: number; stock: number },
): Promise<void> {
  await rethrowDuplicate('size', () =>
    prisma.sku.create({ data: { ...sku, colorwayId }, select: { id: true } }),
  )
}

async function rethrowDuplicate<T>(
  field: DuplicateCatalogError['field'],
  write: () => Promise<T>,
): Promise<T> {
  try {
    return await write()
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new DuplicateCatalogError(field)
    }
    throw error
  }
}
