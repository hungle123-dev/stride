import { Prisma } from '../generated/prisma/client.ts'
import type { Role } from '../utils/tokens.ts'
import { prisma } from '../utils/prisma.ts'
import type { Db } from './transaction.repository.ts'

export interface UserRow {
  id: string
  email: string
  fullName: string
  role: Role
  passwordHash: string
}

export const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  passwordHash: true,
} as const

/** Email là citext nên tìm không phân biệt hoa thường. */
export async function findUserByEmail(email: string): Promise<UserRow | null> {
  return prisma.user.findUnique({ where: { email }, select: USER_SELECT })
}

export async function findUserById(id: string): Promise<UserRow | null> {
  return prisma.user.findUnique({ where: { id }, select: USER_SELECT })
}

/** Tạo người dùng; null nếu email đã có (kể cả khi hai request đăng ký cùng lúc). */
export async function insertUser(data: {
  email: string
  fullName: string
  passwordHash: string
}): Promise<UserRow | null> {
  try {
    return await prisma.user.create({ data, select: USER_SELECT })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null
    throw error
  }
}

/**
 * Khoá dòng user tới hết transaction, để các thao tác trên dữ liệu của cùng một người (như sổ
 * địa chỉ) chạy lần lượt: hai request thêm địa chỉ cùng lúc không cùng đếm được 9.
 */
export async function lockUser(userId: string, db: Db): Promise<void> {
  await db.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`
}
