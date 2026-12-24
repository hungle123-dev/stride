import { runInTransaction, type Db } from '../repositories/transaction.repository.ts'
import { lockUser } from '../repositories/user-lock.repository.ts'

/**
 * Chạy `work` trong một transaction đã khoá dòng user, để các thao tác ghi trên dữ liệu của
 * cùng một khách (sổ địa chỉ, giỏ hàng) chạy lần lượt: hai request cùng lúc không cùng đếm
 * được 9 địa chỉ hay 19 dòng. Khoá chỉ theo từng khách, khách khác không phải chờ.
 */
export function withUserLock<T>(userId: string, work: (tx: Db) => Promise<T>): Promise<T> {
  return runInTransaction(async (tx) => {
    await lockUser(userId, tx)
    return work(tx)
  })
}
