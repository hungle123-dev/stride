import { prisma } from '../../../shared/infra/prisma.ts'
import {
  definedOnly,
  rethrowUniqueViolation,
  type Changes,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'

/** Slug sinh từ tên; trùng nghĩa là đã có mục cùng tên. */
const UNIQUE = { categories_slug_key: 'name', sports_slug_key: 'name' } as const

export interface SportWrite {
  name: string
  position: number
  isActive: boolean
}

export interface CategoryWrite extends SportWrite {
  parentId: string | null
}

export interface AdminSportRow extends SportWrite {
  id: string
  slug: string
  productCount: number
}

export interface AdminCategoryRow extends AdminSportRow {
  parentId: string | null
}

const SPORT_SELECT = {
  id: true,
  name: true,
  slug: true,
  position: true,
  isActive: true,
  _count: { select: { products: true } },
} as const

const CATEGORY_SELECT = { ...SPORT_SELECT, parentId: true } as const

const withCount = <T extends { _count: { products: number } }>({ _count, ...row }: T) => ({
  ...row,
  productCount: _count.products,
})

/**
 * Khoá mọi danh mục tới hết transaction: hai lần đổi cha cùng lúc phải lần lượt, không thì mỗi
 * bên thấy bên kia còn là gốc và tạo ra cây ba cấp. Bảng chỉ vài chục dòng.
 */
export async function lockCategories(db: Db): Promise<void> {
  await db.$queryRaw`SELECT id FROM categories FOR NO KEY UPDATE`
}

export async function findAdminCategories(db: Db = prisma): Promise<AdminCategoryRow[]> {
  const rows = await db.category.findMany({
    select: CATEGORY_SELECT,
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
  })
  return rows.map(withCount)
}

export async function findAdminSports(db: Db = prisma): Promise<AdminSportRow[]> {
  const rows = await db.sport.findMany({
    select: SPORT_SELECT,
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
  })
  return rows.map(withCount)
}

export async function insertCategory(
  data: CategoryWrite & { slug: string },
  db: Db,
): Promise<AdminCategoryRow> {
  const create = () => db.category.create({ data, select: CATEGORY_SELECT })
  return withCount(await rethrowUniqueViolation(create, UNIQUE))
}

export async function insertSport(
  data: SportWrite & { slug: string },
  db: Db,
): Promise<AdminSportRow> {
  const create = () => db.sport.create({ data, select: SPORT_SELECT })
  return withCount(await rethrowUniqueViolation(create, UNIQUE))
}

export async function updateCategoryById(
  id: string,
  changes: Changes<CategoryWrite>,
  db: Db,
): Promise<AdminCategoryRow> {
  return withCount(
    await db.category.update({
      where: { id },
      data: definedOnly(changes),
      select: CATEGORY_SELECT,
    }),
  )
}

export async function updateSportById(
  id: string,
  changes: Changes<SportWrite>,
  db: Db,
): Promise<AdminSportRow> {
  return withCount(
    await db.sport.update({ where: { id }, data: definedOnly(changes), select: SPORT_SELECT }),
  )
}

export async function lockSportById(id: string, db: Db): Promise<void> {
  await db.$queryRaw`SELECT id FROM sports WHERE id = ${id}::uuid FOR NO KEY UPDATE`
}
