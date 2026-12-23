import type { Role } from '../models/role.ts'
import { prisma } from '../utils/prisma.ts'
import { rethrowUniqueViolation, type Db } from './transaction.repository.ts'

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
export async function findUserByEmail(email: string, db: Db = prisma): Promise<UserRow | null> {
  return db.user.findUnique({ where: { email }, select: USER_SELECT })
}

export async function findUserById(id: string, db: Db = prisma): Promise<UserRow | null> {
  return db.user.findUnique({ where: { id }, select: USER_SELECT })
}

/**
 * Tạo người dùng. Email đã có (kể cả khi hai request đăng ký cùng lúc) thì ném
 * `UniqueViolationError('email')`.
 */
export async function insertUser(
  data: {
    email: string
    fullName: string
    passwordHash: string
  },
  db: Db = prisma,
): Promise<UserRow> {
  return rethrowUniqueViolation(() => db.user.create({ data, select: USER_SELECT }), {
    users_email_key: 'email',
  })
}

/**
 * Khoá dòng user tới hết transaction, để các thao tác trên dữ liệu của cùng một người (như sổ
 * địa chỉ) chạy lần lượt: hai request thêm địa chỉ cùng lúc không cùng đếm được 9.
 */
export async function lockUser(userId: string, db: Db = prisma): Promise<void> {
  await db.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`
}
