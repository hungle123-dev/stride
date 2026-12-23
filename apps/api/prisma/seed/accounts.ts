import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import { hashPassword, verifyPassword } from '../../src/utils/password.ts'
import type { Role } from '../../src/utils/tokens.ts'
import { seedId } from './deterministic.ts'

export interface SeedAccount {
  email: string
  fullName: string
  role: Role
  password: string
}

/** Tài khoản mẫu (docs/04-database.md mục 7). Mật khẩu lấy từ `.env`, chỉ dùng ở máy dev. */
export function seedAccounts(env: Record<string, string | undefined>): SeedAccount[] {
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
