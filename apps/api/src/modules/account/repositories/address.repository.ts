import { prisma } from '../../../shared/infra/prisma.ts'
import {
  definedOnly,
  type Changes,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'

export interface AddressRow {
  id: string
  recipientName: string
  phone: string
  province: string
  district: string
  ward: string
  street: string
  isDefault: boolean
}

export type AddressFields = Omit<AddressRow, 'id' | 'isDefault'>

const SELECT = {
  id: true,
  recipientName: true,
  phone: true,
  province: true,
  district: true,
  ward: true,
  street: true,
  isDefault: true,
} as const

/** Mặc định lên đầu, sau đó mới nhất trước. */
export async function findOwnedAddresses(userId: string, db: Db = prisma): Promise<AddressRow[]> {
  return db.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: SELECT,
  })
}

/** Chỉ tìm trong địa chỉ của `userId`: địa chỉ của người khác coi như không tồn tại. */
export async function findOwnedAddress(
  userId: string,
  id: string,
  db: Db = prisma,
): Promise<AddressRow | null> {
  return db.address.findFirst({ where: { id, userId }, select: SELECT })
}

export async function countOwnedAddresses(userId: string, db: Db = prisma): Promise<number> {
  return db.address.count({ where: { userId } })
}

export async function insertAddress(
  data: AddressFields & { userId: string; isDefault: boolean },
  db: Db = prisma,
): Promise<AddressRow> {
  return db.address.create({ data, select: SELECT })
}

export async function updateAddressById(
  id: string,
  data: Changes<AddressFields & { isDefault: boolean }>,
  db: Db = prisma,
): Promise<AddressRow> {
  return db.address.update({ where: { id }, data: definedOnly(data), select: SELECT })
}

export async function deleteAddressById(id: string, db: Db = prisma): Promise<void> {
  await db.address.delete({ where: { id } })
}

/** Bỏ mặc định trước khi đặt cái mới, vì partial unique index chỉ cho một dòng `is_default`. */
export async function revokeDefaultAddress(userId: string, db: Db = prisma): Promise<void> {
  await db.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } })
}

export async function findNewestAddressId(userId: string, db: Db = prisma): Promise<string | null> {
  const row = await db.address.findFirst({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true },
  })
  return row?.id ?? null
}
