import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

const ON_SALE = {
  isActive: true,
  colorway: { isActive: true, product: { isActive: true } },
} as const

export async function findAlertSkuById(skuId: string, db: Db = prisma) {
  return db.sku.findFirst({ where: { id: skuId, ...ON_SALE }, select: { stock: true } })
}

export async function upsertStockAlert(
  data: { userId: string; skuId: string },
  db: Db = prisma,
): Promise<void> {
  await db.stockAlert.upsert({
    where: { userId_skuId: data },
    create: data,
    update: { sentAt: null },
  })
}

/** Số đăng ký đang chờ của khách, không tính size đang đăng ký lại. */
export async function countPendingStockAlerts(
  { userId, skuId }: { userId: string; skuId: string },
  db: Db = prisma,
): Promise<number> {
  return db.stockAlert.count({ where: { userId, sentAt: null, skuId: { not: skuId } } })
}

export async function deleteStockAlertsSentBefore(before: Date, db: Db = prisma): Promise<number> {
  const { count } = await db.stockAlert.deleteMany({ where: { sentAt: { lt: before } } })
  return count
}

/** Đăng ký đang chờ mà size đã có hàng trở lại, cũ nhất trước. */
export async function findDueStockAlerts(take: number, now: Date, db: Db = prisma) {
  // Suất của đợt mở bán được trả về kho liên tục; báo từng lần là gửi thư cho cả hàng chờ
  const noDrop = { drops: { none: { endsAt: { gt: now } } } }
  return db.stockAlert.findMany({
    where: {
      sentAt: null,
      sku: { stock: { gt: 0 }, ...ON_SALE, colorway: { ...ON_SALE.colorway, ...noDrop } },
    },
    select: { userId: true, skuId: true },
    orderBy: { createdAt: 'asc' },
    take,
  })
}

/** Nội dung của một thư báo có hàng; null khi sản phẩm đã thôi bán. */
export async function findStockAlertMail(
  { userId, skuId }: { userId: string; skuId: string },
  db: Db = prisma,
) {
  return db.stockAlert.findFirst({
    where: { userId, skuId, sku: ON_SALE },
    select: {
      user: { select: { email: true, fullName: true } },
      sku: {
        select: {
          size: true,
          colorway: {
            select: {
              name: true,
              styleCode: true,
              product: { select: { name: true, slug: true } },
            },
          },
        },
      },
    },
  })
}

/** false khi worker khác đã nhận dòng này: hai bản worker không gửi trùng. */
export async function claimStockAlert(
  { userId, skuId }: { userId: string; skuId: string },
  at: Date,
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.stockAlert.updateMany({
    where: { userId, skuId, sentAt: null },
    data: { sentAt: at },
  })
  return count === 1
}
