import { fieldError, type ErrorCode } from '../infra/app-error.ts'
import { UniqueViolationError } from '../repositories/transaction.repository.ts'

export interface Conflict {
  code: ErrorCode
  detail: string
  /** Ô nhập bị lỗi, khi khác tên cột bị trùng */
  path?: string
}

/** Đổi lỗi trùng UNIQUE của cột đã biết thành lỗi ở ô nhập; lỗi khác ném nguyên. */
export async function uniqueConflict<T>(
  write: () => Promise<T>,
  conflicts: Record<string, Conflict>,
): Promise<T> {
  try {
    return await write()
  } catch (error) {
    if (!(error instanceof UniqueViolationError)) throw error
    const conflict = conflicts[error.field]
    if (conflict === undefined) throw error
    throw fieldError(conflict.path ?? error.field, conflict.detail, conflict.code)
  }
}
