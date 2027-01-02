import { deleteBankAccountsClosedBefore } from '../repositories/return.repository.ts'

const KEEP_MS = 30 * 24 * 60 * 60 * 1000

/**
 * FR-RET-03: số tài khoản chỉ cần để chuyển tiền hoàn. Giữ thêm 30 ngày để tra khi khách báo chưa
 * nhận được, rồi xoá. Mã giao dịch hoàn vẫn còn ở bảng hoàn tiền.
 */
export async function purgeBankAccounts(now: Date): Promise<number> {
  return deleteBankAccountsClosedBefore(new Date(now.getTime() - KEEP_MS))
}
