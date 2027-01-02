import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { BankAccount, ReturnLine, ReturnStatus } from '../models/return.ts'

const RETURN_SELECT = {
  id: true,
  status: true,
  reason: true,
  note: true,
  refundAmount: true,
  createdAt: true,
  items: { select: { skuId: true, quantity: true }, orderBy: { skuId: 'asc' } },
} as const

/** Đơn kèm những gì cần để xét đổi trả; `userId` để khách chỉ thấy đơn của mình. */
export async function findOrderForReturn(
  { code, userId }: { code: string; userId: string },
  db: Db = prisma,
) {
  return db.order.findFirst({
    where: { code, userId },
    select: {
      id: true,
      status: true,
      paymentMethod: true,
      subtotal: true,
      discount: true,
      items: { select: { skuId: true, quantity: true, unitPrice: true } },
      history: { where: { toStatus: 'DELIVERED' }, select: { createdAt: true } },
      returns: { select: RETURN_SELECT, orderBy: { createdAt: 'desc' } },
    },
  })
}

export async function insertReturn(
  data: {
    orderId: string
    reason: string
    refundAmount: number
    items: ReturnLine[]
    bank: BankAccount | null
  },
  db: Db = prisma,
): Promise<void> {
  const { items, bank, ...request } = data
  const account = bank && {
    bankName: bank.bank,
    bankAccount: bank.number,
    bankHolder: bank.holder,
  }
  await db.orderReturn.create({ data: { ...request, ...account, items: { create: items } } })
}

const ADMIN_SELECT = {
  ...RETURN_SELECT,
  orderId: true,
  bankName: true,
  bankAccount: true,
  bankHolder: true,
  order: {
    select: {
      code: true,
      user: { select: { email: true, fullName: true } },
      items: {
        select: { skuId: true, productName: true, colorwayName: true, size: true },
      },
    },
  },
} as const

export async function findReturnById(id: string, db: Db = prisma) {
  return db.orderReturn.findUnique({ where: { id }, select: ADMIN_SELECT })
}

const byStatus = (status: ReturnStatus | undefined) => (status === undefined ? {} : { status })

export async function countReturns(status?: ReturnStatus, db: Db = prisma): Promise<number> {
  return db.orderReturn.count({ where: byStatus(status) })
}

export async function findReturns(
  { status, skip, take }: { status?: ReturnStatus | undefined; skip: number; take: number },
  db: Db = prisma,
) {
  // Cũ nhất trước: khách gửi sớm được xử lý sớm
  return db.orderReturn.findMany({
    where: byStatus(status),
    select: ADMIN_SELECT,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    skip,
    take,
  })
}

/** false khi người khác đã chuyển trước: điều kiện `status` nằm trong chính câu UPDATE. */
export async function updateReturnStatus(
  { id, from, to, note }: { id: string; from: ReturnStatus; to: ReturnStatus; note: string | null },
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.orderReturn.updateMany({
    where: { id, status: from },
    data: { status: to, ...(note !== null && { note }) },
  })
  return count === 1
}

/** Yêu cầu đã đóng không đổi gì nữa, nên `updated_at` là lúc nó đóng. */
export async function deleteBankAccountsClosedBefore(
  before: Date,
  db: Db = prisma,
): Promise<number> {
  const { count } = await db.orderReturn.updateMany({
    where: {
      status: { in: ['REFUNDED', 'REJECTED'] },
      updatedAt: { lt: before },
      bankAccount: { not: null },
    },
    data: { bankName: null, bankAccount: null, bankHolder: null },
  })
  return count
}
