import { hash, verify } from '@node-rs/argon2'

/**
 * argon2id theo khuyến nghị OWASP (06-security mục 3, NFR-04): 19 MiB bộ nhớ, 2 vòng, 1 luồng.
 * Không truyền `algorithm` vì mặc định của thư viện đã là argon2id (enum của nó là `const enum`,
 * không dùng được khi biên dịch từng file riêng); test kiểm tra tiền tố `$argon2id$`.
 */
const OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 }

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS)
}

/** false nếu sai mật khẩu hoặc chuỗi băm hỏng; không ném lỗi, để nơi gọi trả cùng một thông báo. */
export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password)
  } catch {
    return false
  }
}
