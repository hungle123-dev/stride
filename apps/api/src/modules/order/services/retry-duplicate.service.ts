import { UniqueViolationError } from '../../../shared/repositories/transaction.repository.ts'

const WRITE_ATTEMPTS = 3

/**
 * Lỗi unique làm PostgreSQL huỷ cả transaction, nên phải chạy lại `write` từ đầu ở bên ngoài.
 * Trùng mã đơn thì lần sau sinh mã khác; trùng key thì lần sau rơi vào nhánh replay.
 */
export async function retryOnDuplicate<T>(write: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await write()
    } catch (error) {
      if (!(error instanceof UniqueViolationError) || attempt >= WRITE_ATTEMPTS) throw error
    }
  }
}
