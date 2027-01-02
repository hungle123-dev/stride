import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

/** Cổng còn có thể báo tiền về cho giao dịch đã hết hạn trong chừng này (FR-PAY-06). */
const LATE_MONEY_MS = 24 * 60 * 60_000

/**
 * Còn cần liên lạc với khách: đơn đang đi, yêu cầu trả đang mở, tiền cửa hàng còn nợ, hay giao dịch
 * có thể đã trừ tiền mà chưa có kết quả. Xoá lúc này là mất email để báo hoàn tiền.
 */
export async function hasOpenBusiness(
  userId: string,
  now: Date,
  db: Db = prisma,
): Promise<boolean> {
  const orders = await db.order.count({
    where: {
      userId,
      OR: [
        { status: { in: ['PENDING', 'CONFIRMED', 'SHIPPING'] } },
        { returns: { some: { status: { in: ['REQUESTED', 'APPROVED', 'RECEIVED'] } } } },
        { status: 'CANCELLED', payments: { some: { status: 'SUCCEEDED', refundedAt: null } } },
        {
          payments: {
            some: {
              status: { in: ['PENDING', 'EXPIRED'] },
              OR: [
                { suspectAt: { not: null } },
                { createdAt: { gt: new Date(now.getTime() - LATE_MONEY_MS) } },
              ],
            },
          },
        },
      ],
    },
  })
  return orders > 0 || (await hasDoubleCharge(userId, db))
}

/** Đơn giữ hai khoản thu là còn nợ một khoản, như `refundableIds` của module `order`. */
async function hasDoubleCharge(userId: string, db: Db): Promise<boolean> {
  const orders = await db.payment.groupBy({
    by: ['orderId'],
    where: { status: 'SUCCEEDED', refundedAt: null, order: { userId } },
    having: { orderId: { _count: { gt: 1 } } },
  })
  return orders.length > 0
}

/**
 * Xoá mọi thứ chỉ phục vụ tài khoản và ẩn danh dòng `users`. Đơn giữ nguyên (cần cho đối chiếu
 * tiền), nên dòng user không xoá được; số tài khoản ngân hàng đã dùng xong thì bỏ.
 */
export async function deleteAccountData(
  { userId, passwordHash, now }: { userId: string; passwordHash: string; now: Date },
  db: Db = prisma,
): Promise<void> {
  const where = { userId }
  await db.refreshToken.deleteMany({ where })
  await db.emailToken.deleteMany({ where })
  await db.address.deleteMany({ where })
  await db.cart.deleteMany({ where })
  await db.favorite.deleteMany({ where })
  await db.stockAlert.deleteMany({ where })
  await db.recoveryCode.deleteMany({ where })
  await db.orderReturn.updateMany({
    where: { order: { userId } },
    data: { bankName: null, bankAccount: null, bankHolder: null },
  })
  await db.user.update({
    where: { id: userId },
    data: {
      email: `deleted-${userId}@deleted.invalid`,
      fullName: 'Tài khoản đã xoá',
      passwordHash,
      emailVerifiedAt: null,
      lockedAt: now,
      totpSecret: null,
      totpEnabledAt: null,
      totpLastStep: null,
    },
  })
}
