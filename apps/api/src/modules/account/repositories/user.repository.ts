import { prisma } from '../../../shared/infra/prisma.ts'
import type { Role } from '../../../shared/models/role.ts'
import {
  rethrowUniqueViolation,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'

export interface UserRow {
  id: string
  email: string
  fullName: string
  role: Role
  passwordHash: string
  emailVerifiedAt: Date | null
  lockedAt: Date | null
}

export const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  passwordHash: true,
  emailVerifiedAt: true,
  lockedAt: true,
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

/** null nếu tài khoản không còn. */
export async function updateUserName(
  id: string,
  fullName: string,
  db: Db = prisma,
): Promise<UserRow | null> {
  const [row] = await db.user.updateManyAndReturn({
    where: { id },
    data: { fullName },
    select: USER_SELECT,
  })
  return row ?? null
}

export async function updateUserPassword(
  id: string,
  passwordHash: string,
  db: Db = prisma,
): Promise<void> {
  await db.user.update({ where: { id }, data: { passwordHash } })
}

/** Giữ lần xác minh đầu tiên. */
export async function markEmailVerified(id: string, at: Date, db: Db = prisma): Promise<void> {
  await db.user.updateMany({ where: { id, emailVerifiedAt: null }, data: { emailVerifiedAt: at } })
}

export async function updateUserEmail(
  id: string,
  email: string,
  db: Db = prisma,
): Promise<UserRow> {
  const write = () => db.user.update({ where: { id }, data: { email }, select: USER_SELECT })
  return rethrowUniqueViolation(write, { users_email_key: 'email' })
}
