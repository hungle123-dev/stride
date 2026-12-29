import { availableParallelism } from 'node:os'
import { hash, verify } from '@node-rs/argon2'
import { createSharedLimiter } from '../../../shared/infra/shared-limiter.ts'

/**
 * argon2id theo khuyến nghị OWASP (06-security mục 3, NFR-04): 19 MiB bộ nhớ, 2 vòng, 1 luồng.
 * Không truyền `algorithm` vì mặc định của thư viện đã là argon2id (enum của nó là `const enum`,
 * không dùng được khi biên dịch từng file riêng); test kiểm tra tiền tố `$argon2id$`.
 */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 }

// Băm ăn trọn một nhân CPU: chừa một nhân cho người đang xem hàng. Hàng chờ ngắn để người đăng
// nhập nhận 503 sớm chứ không chờ nhiều giây (số đo ở docs/11)
const inTurn = createSharedLimiter('password', Math.max(1, availableParallelism() - 1), 32)

export function hashPassword(password: string): Promise<string> {
  return inTurn(() => hash(password, OPTIONS))
}

/** false nếu sai mật khẩu hoặc chuỗi băm hỏng; không ném lỗi, để nơi gọi trả cùng một thông báo. */
export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  // `catch` nằm trên chính lời gọi verify: lỗi 503 của hàng chờ không được thành "sai mật khẩu"
  return inTurn(() => verify(passwordHash, password).catch(() => false))
}
