import { prisma } from '../utils/prisma.ts'

/** Gửi `SELECT 1`; ném lỗi nếu database không trả lời. */
export async function pingDatabase(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`
}
