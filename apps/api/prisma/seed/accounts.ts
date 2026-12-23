import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import type { Role } from '../../src/models/role.ts'
import { hashPassword, verifyPassword } from '../../src/utils/password.ts'
import { seedId } from './deterministic.ts'

export interface SeedAccount {
  email: string
  fullName: string
  role: Role
  password: string
}

const MIN_PRODUCTION_PASSWORD = 16

/**
 * Tài khoản mẫu (docs/04-database.md mục 7). Ở máy dev là hai tài khoản `@stride.local`, mật khẩu
 * lấy từ `.env`. Ở production chỉ có một admin: email và mật khẩu truyền lúc chạy seed, không
 * nằm trong file nào trên VPS, và không có tài khoản khách mà ai đọc repo cũng biết email.
 */
export function seedAccounts(env: Record<string, string | undefined>): SeedAccount[] {
  if (env['NODE_ENV'] === 'production') return [productionAdmin(env)]
  const admin = env['SEED_ADMIN_PASSWORD']
  const customer = env['SEED_CUSTOMER_PASSWORD']
  if (!admin || !customer) {
    throw new Error('Thiếu SEED_ADMIN_PASSWORD hoặc SEED_CUSTOMER_PASSWORD (xem .env.example)')
  }
  return [
    { email: 'admin@stride.local', fullName: 'Quản trị Stride', role: 'ADMIN', password: admin },
    {
      email: 'customer@stride.local',
      fullName: 'Khách Stride',
      role: 'CUSTOMER',
      password: customer,
    },
  ]
}

function productionAdmin(env: Record<string, string | undefined>): SeedAccount {
  const email = env['SEED_ADMIN_EMAIL']
  const password = env['SEED_ADMIN_PASSWORD'] ?? ''
  if (!email || password.length < MIN_PRODUCTION_PASSWORD) {
    throw new Error(
      `Production cần SEED_ADMIN_EMAIL và SEED_ADMIN_PASSWORD dài ít nhất ${MIN_PRODUCTION_PASSWORD} ký tự`,
    )
  }
  return { email, fullName: 'Quản trị Stride', role: 'ADMIN', password }
}

/**
 * Ghi tài khoản mẫu. Băm argon2 có salt ngẫu nhiên, nên chỉ băm lại khi mật khẩu trong `.env`
 * đã đổi; nhờ vậy chạy lại seed vẫn cho cùng dữ liệu.
 */
export async function seedUsers(prisma: PrismaClient, accounts: SeedAccount[]): Promise<void> {
  for (const account of accounts) {
    const existing = await prisma.user.findUnique({ where: { email: account.email } })
    const passwordHash =
      existing && (await verifyPassword(existing.passwordHash, account.password))
        ? existing.passwordHash
        : await hashPassword(account.password)
    const data = { fullName: account.fullName, role: account.role, passwordHash }
    await prisma.user.upsert({
      where: { email: account.email },
      create: { id: seedId(`user:${account.email}`), email: account.email, ...data },
      update: data,
    })
  }
}
