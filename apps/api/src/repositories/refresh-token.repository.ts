import { prisma } from '../utils/prisma.ts'

export interface NewRefreshToken {
  userId: string
  tokenHash: string
  familyId: string
  expiresAt: Date
  userAgent: string | null
  ip: string | null
}

export async function insertRefreshToken(data: NewRefreshToken): Promise<{ id: string }> {
  return prisma.refreshToken.create({ data, select: { id: true } })
}
