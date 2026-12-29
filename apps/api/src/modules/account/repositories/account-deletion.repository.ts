import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

/** Đơn đang đi, yêu cầu trả đang mở, hay tiền cửa hàng còn nợ: còn cần liên lạc với khách. */
export async function hasOpenBusiness(userId: string, db: Db = prisma): Promise<boolean> {
  const orders = await db.order.count({
    where: {
      userId,
      OR: [
        { status: { in: ['PENDING', 'CONFIRMED', 'SHIPPING'] } },
        { returns: { some: { status: { in: ['REQUESTED', 'APPROVED', 'RECEIVED'] } } } },
        { status: 'CANCELLED', payments: { some: { status: 'SUCCEEDED', refundedAt: null } } },
      ],
    },
  })
  return orders > 0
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
