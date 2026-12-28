import { fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { uniqueConflict } from '../../../shared/services/unique-conflict.service.ts'
import { pickChanged, recordAudit } from '../../audit/index.ts'
import type {
  CreateCategoryInput,
  CreateSportInput,
  UpdateCategoryInput,
  UpdateSportInput,
} from '../http/taxonomy-admin.schema.ts'
import { slugify } from '../models/slug.ts'
import {
  findAdminCategories,
  findAdminSports,
  insertCategory,
  insertSport,
  lockCategories,
  lockSportById,
  updateCategoryById,
  updateSportById,
  type AdminCategoryRow,
  type AdminSportRow,
} from '../repositories/taxonomy-admin.repository.ts'

export const listAdminCategories = (): Promise<AdminCategoryRow[]> => findAdminCategories()
export const listAdminSports = (): Promise<AdminSportRow[]> => findAdminSports()

/** FR-ADM-15: danh mục tối đa hai cấp như menu, nên cũng không tạo được vòng cha con. */
function assertParent(
  rows: readonly AdminCategoryRow[],
  parentId: string | null,
  id?: string,
): void {
  if (parentId === null) return
  const parent = rows.find((row) => row.id === parentId)
  if (parent === undefined || parent.id === id || parent.parentId !== null) {
    throw fieldError('parentId', 'Chọn một danh mục cấp một khác')
  }
  if (rows.some((row) => row.parentId === id)) {
    throw fieldError('parentId', 'Danh mục đang có mục con nên phải ở cấp một')
  }
}

function slugFrom(name: string): string {
  const slug = slugify(name)
  if (slug === '') throw fieldError('name', 'Tên cần có chữ hoặc số')
  return slug
}

// Đổi tên thì slug giữ nguyên nên UNIQUE không chặn được trùng tên: so theo cách sinh slug
function assertNameFree(rows: readonly { id: string; name: string }[], id: string, name: string) {
  const wanted = slugFrom(name)
  if (rows.some((row) => row.id !== id && slugify(row.name) === wanted)) {
    throw fieldError('name', 'Đã có mục cùng tên', 'SLUG_TAKEN')
  }
}

// UNIQUE nằm ở slug, mà slug sinh từ tên
const nameChecked = <T>(write: () => Promise<T>) =>
  uniqueConflict(write, { name: { code: 'SLUG_TAKEN', detail: 'Đã có mục cùng tên' } })

export function createCategory(
  input: CreateCategoryInput,
  actorId: string,
): Promise<AdminCategoryRow> {
  const data = { ...input, slug: slugFrom(input.name), isActive: true }
  return nameChecked(() =>
    runInTransaction(async (tx) => {
      await lockCategories(tx)
      assertParent(await findAdminCategories(tx), input.parentId)
      const row = await insertCategory(data, tx)
      const log = { actorId, targetId: row.id, targetLabel: row.name, after: input }
      await recordAudit({ ...log, action: 'category.create' }, tx)
      return row
    }),
  )
}

export function updateCategory(
  id: string,
  input: UpdateCategoryInput,
  actorId: string,
): Promise<AdminCategoryRow> {
  return runInTransaction(async (tx) => {
    await lockCategories(tx)
    const rows = await findAdminCategories(tx)
    const current = rows.find((row) => row.id === id)
    if (current === undefined) throw notFound('danh mục')
    if (input.parentId !== undefined) assertParent(rows, input.parentId, id)
    if (input.name !== undefined) assertNameFree(rows, id, input.name)
    const before = pickChanged(current, input)
    const log = { actorId, targetId: id, targetLabel: current.name, before, after: input }
    await recordAudit({ ...log, action: 'category.update' }, tx)
    return updateCategoryById(id, input, tx)
  })
}

export function createSport(input: CreateSportInput, actorId: string): Promise<AdminSportRow> {
  const data = { ...input, slug: slugFrom(input.name), isActive: true }
  return nameChecked(() =>
    runInTransaction(async (tx) => {
      const row = await insertSport(data, tx)
      const log = { actorId, targetId: row.id, targetLabel: row.name, after: input }
      await recordAudit({ ...log, action: 'sport.create' }, tx)
      return row
    }),
  )
}

export function updateSport(
  id: string,
  input: UpdateSportInput,
  actorId: string,
): Promise<AdminSportRow> {
  return runInTransaction(async (tx) => {
    await lockSportById(id, tx)
    const rows = await findAdminSports(tx)
    const current = rows.find((row) => row.id === id)
    if (current === undefined) throw notFound('môn thể thao')
    if (input.name !== undefined) assertNameFree(rows, id, input.name)
    const before = pickChanged(current, input)
    const log = { actorId, targetId: id, targetLabel: current.name, before, after: input }
    await recordAudit({ ...log, action: 'sport.update' }, tx)
    return updateSportById(id, input, tx)
  })
}
