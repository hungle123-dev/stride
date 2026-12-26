import { prisma } from '../../../shared/infra/prisma.ts'
import {
  definedOnly,
  type Changes,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'

const ADMIN_SELECT = {
  id: true,
  opensAt: true,
  endsAt: true,
  colorway: {
    select: {
      id: true,
      name: true,
      styleCode: true,
      product: { select: { name: true } },
      skus: { where: { isActive: true }, select: { stock: true } },
    },
  },
  _count: { select: { orders: true } },
} as const

export async function findDropForPurchaseById(id: string, db: Db = prisma) {
  return db.drop.findUnique({
    where: { id },
    select: {
      opensAt: true,
      endsAt: true,
      colorway: { select: { skus: { where: { isActive: true }, select: { id: true } } } },
    },
  })
}

/** Đợt sắp mở và đang mở của hàng đang bán, mở sớm nhất trước. */
export async function findUpcomingDrops(now: Date, db: Db = prisma) {
  return db.drop.findMany({
    where: { endsAt: { gt: now }, colorway: { isActive: true, product: { isActive: true } } },
    orderBy: [{ opensAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      opensAt: true,
      endsAt: true,
      colorway: {
        select: {
          name: true,
          styleCode: true,
          price: true,
          salePrice: true,
          images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, alt: true } },
          product: { select: { name: true, slug: true } },
          skus: {
            where: { isActive: true },
            orderBy: { sizeOrder: 'asc' },
            select: { id: true, size: true, stock: true },
          },
        },
      },
    },
  })
}

export async function findDrops(db: Db = prisma) {
  // Đợt mới nhất trước: việc đang làm nằm ở đầu bảng
  return db.drop.findMany({ select: ADMIN_SELECT, orderBy: [{ opensAt: 'desc' }, { id: 'desc' }] })
}

export async function findDropById(id: string, db: Db = prisma) {
  return db.drop.findUnique({ where: { id }, select: ADMIN_SELECT })
}

export type AdminDropRow = NonNullable<Awaited<ReturnType<typeof findDropById>>>

/** Có đợt khác của phối màu chạm vào khoảng giờ này không. Người gọi đã khoá phối màu. */
export async function countOverlappingDrops(
  window: { colorwayId: string; opensAt: Date; endsAt: Date; exceptId?: string },
  db: Db = prisma,
): Promise<number> {
  const { colorwayId, opensAt, endsAt, exceptId } = window
  return db.drop.count({
    where: {
      colorwayId,
      opensAt: { lt: endsAt },
      endsAt: { gt: opensAt },
      ...(exceptId !== undefined && { id: { not: exceptId } }),
    },
  })
}

export async function insertDrop(
  data: { colorwayId: string; opensAt: Date; endsAt: Date },
  db: Db = prisma,
): Promise<string> {
  const { id } = await db.drop.create({ data, select: { id: true } })
  return id
}

export async function updateDropById(
  id: string,
  changes: Changes<{ opensAt: Date; endsAt: Date }>,
  db: Db = prisma,
): Promise<void> {
  await db.drop.update({ where: { id }, data: definedOnly(changes) })
}

export async function deleteDropById(id: string, db: Db = prisma): Promise<void> {
  await db.drop.delete({ where: { id } })
}
