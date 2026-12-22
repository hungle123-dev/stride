import { prisma } from '../utils/prisma.ts'

export interface SportRow {
  id: string
  name: string
  slug: string
}

/** Mọi môn, xếp theo `position` rồi theo tên. */
export async function findAllSports(): Promise<SportRow[]> {
  return prisma.sport.findMany({
    select: { id: true, name: true, slug: true },
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
  })
}
