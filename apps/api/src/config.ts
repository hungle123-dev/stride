import { z } from 'zod'

// Giá trị mẫu trong .env.example; dùng ở production nghĩa là quên cấu hình secret thật.
const SAMPLE_JWT_SECRET = 'dev-only-secret-change-me-dev-only-secret-change-me'
const SAMPLE_PAYMENT_SECRET = 'dev-only-gateway-secret-dev-only-gateway-secret'
const MIN_SECRET_BYTES = 32

const durationSchema = z.string().regex(/^\d+[smhd]$/, 'phải có dạng 15m, 7d, 3600s')
const vndSchema = z.coerce.number().int().nonnegative()

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: 'phải là URL postgresql://' }),
    // Số kết nối tối đa tới PostgreSQL của một tiến trình API (08-operations)
    DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
    JWT_SECRET: z.string().refine((value) => Buffer.byteLength(value) >= MIN_SECRET_BYTES, {
      error: `phải dài ít nhất ${MIN_SECRET_BYTES} byte`,
    }),
    ACCESS_TOKEN_TTL: durationSchema.default('15m'),
    REFRESH_TOKEN_TTL: durationSchema.default('7d'),
    SHIPPING_FEE: vndSchema.default(30_000),
    FREE_SHIPPING_THRESHOLD: vndSchema.default(2_000_000),
    WEB_ORIGIN: z.url().default('http://localhost:5173'),
    // Số reverse proxy đứng trước API; sai số này thì req.ip là IP của proxy (06-security mục 3)
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(300),
    // Chỉ worker dùng ba biến dưới (ADR-0011); API không kết nối Redis hay SMTP
    REDIS_URL: z
      .url({ protocol: /^rediss?$/, error: 'phải là URL redis:// hoặc rediss://' })
      .default('redis://localhost:56379'),
    SMTP_URL: z
      .url({ protocol: /^smtps?$/, error: 'phải là URL smtp:// hoặc smtps://' })
      .default('smtp://localhost:1025'),
    MAIL_FROM: z.string().min(3).default('Stride <no-reply@stride.local>'),
    // Cổng thanh toán (ADR-0012): nơi `paymentUrl` trỏ tới, khoá HMAC chung với cổng, hạn trả (BR-14)
    PAYMENT_GATEWAY_URL: z.url().default('http://localhost:4000'),
    PAYMENT_GATEWAY_SECRET: z
      .string()
      .refine((value) => Buffer.byteLength(value) >= MIN_SECRET_BYTES, {
        error: `phải dài ít nhất ${MIN_SECRET_BYTES} byte`,
      })
      .default(SAMPLE_PAYMENT_SECRET),
    PAYMENT_TTL: durationSchema.default('15m'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return
    const samples = { JWT_SECRET: SAMPLE_JWT_SECRET, PAYMENT_GATEWAY_SECRET: SAMPLE_PAYMENT_SECRET }
    for (const [name, sample] of Object.entries(samples)) {
      if (env[name as keyof typeof samples] !== sample) continue
      ctx.addIssue({
        code: 'custom',
        path: [name],
        message: 'vẫn là giá trị mẫu của .env.example; không được dùng ở production',
      })
    }
  })

export type Config = z.infer<typeof envSchema>

export class ConfigError extends Error {
  override name = 'ConfigError'
}

/** Đọc và kiểm tra biến môi trường. Sai hoặc thiếu thì ném ConfigError liệt kê từng biến. */
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const result = envSchema.safeParse(env)
  if (result.success) return result.data

  const lines = result.error.issues.map((issue) => {
    const name = issue.path.join('.') || '(env)'
    const message =
      env[name] === undefined && issue.code === 'invalid_type' ? 'bị thiếu' : issue.message
    return `  - ${name}: ${message}`
  })
  throw new ConfigError(`Cấu hình không hợp lệ:\n${lines.join('\n')}`)
}

function loadOrExit(): Config {
  try {
    return loadConfig(process.env)
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error
    // Fail-fast: in rõ biến nào sai rồi thoát, thay vì chạy với cấu hình hỏng.
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  }
}

export const config: Config = loadOrExit()
