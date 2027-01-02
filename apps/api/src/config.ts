import { z } from 'zod'
import { durationToMs } from './shared/models/duration.ts'
import { shippingFees } from './shared/models/shipping.ts'

// Giá trị mẫu trong .env.example; dùng ở production nghĩa là quên cấu hình secret thật.
const SAMPLE_JWT_SECRET = 'dev-only-secret-change-me-dev-only-secret-change-me'
const SAMPLE_VNPAY_TMN_CODE = 'DEVONLY0'
const SAMPLE_VNPAY_HASH_SECRET = 'DEVONLYHASHSECRETDEVONLYHASHSEC0'
const MIN_SECRET_BYTES = 32

const durationSchema = z.string().regex(/^\d+[smhd]$/, 'phải có dạng 15m, 7d, 3600s')
// Biến tuỳ chọn để trống trong .env thì như không đặt
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional())
const vndSchema = z.coerce.number().int().nonnegative()
const secretSchema = z.string().refine((value) => Buffer.byteLength(value) >= MIN_SECRET_BYTES, {
  error: `phải dài ít nhất ${MIN_SECRET_BYTES} byte`,
})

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
    JWT_SECRET: secretSchema,
    // FR-AUTH-16: 32 byte base64 để mã hoá khoá TOTP (`openssl rand -base64 32`). Thiếu thì không
    // cài được xác thực hai lớp, và tài khoản đã bật không đăng nhập được
    TOTP_ENCRYPTION_KEY: optional(
      z.string().refine((value) => Buffer.from(value, 'base64').length === 32, {
        error: 'phải là 32 byte base64',
      }),
    ),
    // FR-AUTH-17: nhân viên chưa bật hai lớp thì không vào được /admin. Production bật sẵn ở
    // compose.prod.yaml; máy dev tắt để tài khoản seed vào được ngay
    STAFF_TWO_FACTOR_REQUIRED: optional(z.stringbool()),
    // Khoá cũ trong lúc xoay vòng (INF-21): token ký bằng nó vẫn dùng được tới khi hết hạn.
    // Để trống sau khi xoay xong thì như không đặt
    JWT_SECRET_PREVIOUS: optional(secretSchema),
    ACCESS_TOKEN_TTL: durationSchema.default('15m'),
    REFRESH_TOKEN_TTL: durationSchema.default('7d'),
    // BR-07, BR-23: tên biến mới, nên SHIPPING_FEE cũ còn trong .env của máy chủ không ảnh hưởng
    SHIPPING_FEE_STANDARD: vndSchema.default(0),
    SHIPPING_FEE_EXPRESS: vndSchema.default(40_000),
    WEB_ORIGIN: z.url().default('http://localhost:5173'),
    // Số reverse proxy đứng trước API; sai số này thì req.ip là IP của proxy (06-security mục 3)
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(300),
    // ADR-0025: nơi nhận trace (OTLP/HTTP, ví dụ http://tempo:4318); để trống thì không trace
    OTEL_EXPORTER_OTLP_ENDPOINT: optional(z.url()),
    OTEL_SERVICE_NAME: z.string().min(1).default('stride-api'),
    /** Phần request được ghi trace (ADR-0025). */
    OTEL_TRACES_SAMPLE_RATIO: z.coerce.number().min(0).max(1).default(1),
    // NFR-13: /metrics ở cổng riêng của từng tiến trình, mặc định chỉ nghe trên máy
    METRICS_HOST: z.string().min(1).default('127.0.0.1'),
    METRICS_PORT: z.coerce.number().int().min(0).max(65_535).default(9464),
    WORKER_METRICS_PORT: z.coerce.number().int().min(0).max(65_535).default(9465),
    // INF-30: thư mục bản sao lưu, để worker báo tuổi bản mới nhất; không đặt thì không báo
    BACKUP_DIR: z.string().min(1).optional(),
    // INF-30: bản sao lưu đẩy lên một bucket riêng tư, cùng tài khoản R2 (R2_ACCOUNT_ID) nhưng
    // khoá riêng; thiếu một biến thì không đẩy
    R2_BUCKET_BACKUPS: optional(z.string()),
    R2_BACKUP_ACCESS_KEY_ID: optional(z.string()),
    R2_BACKUP_SECRET_ACCESS_KEY: optional(z.string()),
    // Worker dùng cho hàng đợi (ADR-0011); API chỉ đếm giới hạn ở Redis (ADR-0021)
    REDIS_URL: z
      .url({ protocol: /^rediss?$/, error: 'phải là URL redis:// hoặc rediss://' })
      .default('redis://localhost:56379'),
    // Số bản API chạy cùng lúc: chia giới hạn đồng thời khi Redis hỏng
    API_INSTANCES: z.coerce.number().int().min(1).max(8).default(1),
    // Redis thứ hai cho cache danh mục (ADR-0023); để trống thì đọc thẳng database
    CACHE_URL: optional(
      z.url({ protocol: /^rediss?$/, error: 'phải là URL redis:// hoặc rediss://' }),
    ),
    // Chỉ worker dùng hai biến dưới: API không kết nối SMTP
    SMTP_URL: z
      .url({ protocol: /^smtps?$/, error: 'phải là URL smtp:// hoặc smtps://' })
      .default('smtp://localhost:1025'),
    MAIL_FROM: z.string().min(3).default('Stride <no-reply@stride.local>'),
    // VNPay (ADR-0013): mã website và khoá ký lấy từ trang đăng ký sandbox, đặt trong .env
    VNPAY_TMN_CODE: z
      .string()
      .regex(/^[A-Z0-9]{8}$/, 'là 8 chữ hoa hoặc số')
      .default(SAMPLE_VNPAY_TMN_CODE),
    VNPAY_HASH_SECRET: z
      .string()
      .min(16, 'phải dài ít nhất 16 ký tự')
      .default(SAMPLE_VNPAY_HASH_SECRET),
    VNPAY_PAYMENT_URL: z.url().default('https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'),
    VNPAY_API_URL: z.url().default('https://sandbox.vnpayment.vn/merchant_webapi/api/transaction'),
    // Hạn trả của một giao dịch (BR-14)
    PAYMENT_TTL: durationSchema.default('15m'),
    // Đơn quá hạn mà không hỏi được cổng thì giữ thêm chừng này rồi mới huỷ (FR-PAY-07)
    PAYMENT_LOOKUP_GRACE: durationSchema.default('15m'),
    // Ảnh sản phẩm tải lên R2 (FR-ADM-17); thiếu một biến thì tắt nút tải ảnh
    R2_ACCOUNT_ID: optional(z.string()),
    R2_BUCKET_IMAGES: optional(z.string()),
    R2_ACCESS_KEY_ID: optional(z.string()),
    R2_SECRET_ACCESS_KEY: optional(z.string()),
    IMAGE_PUBLIC_URL: optional(z.url({ protocol: /^https$/, error: 'phải là URL https://' })),
  })
  .superRefine((env, ctx) => {
    if (env.JWT_SECRET_PREVIOUS === env.JWT_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET_PREVIOUS'],
        message: 'trùng JWT_SECRET: đặt khoá cũ ở đây, khoá mới ở JWT_SECRET',
      })
    }
    if (env.STAFF_TWO_FACTOR_REQUIRED && env.TOTP_ENCRYPTION_KEY === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['TOTP_ENCRYPTION_KEY'],
        message: 'bị thiếu: không có khoá thì không nhân viên nào bật được hai lớp để vào /admin',
      })
    }
    if (env.NODE_ENV !== 'production') return
    // Link trong email và link quay về sau thanh toán dựng từ biến này
    if (!env.WEB_ORIGIN.startsWith('https://')) {
      ctx.addIssue({
        code: 'custom',
        path: ['WEB_ORIGIN'],
        message: 'phải là địa chỉ https:// thật của trang',
      })
    }
    // INF-30: chỉ worker có BACKUP_DIR; có sao lưu thì bắt buộc đẩy được ra ngoài máy
    if (env.BACKUP_DIR !== undefined) {
      const offsite = [
        'R2_ACCOUNT_ID',
        'R2_BUCKET_BACKUPS',
        'R2_BACKUP_ACCESS_KEY_ID',
        'R2_BACKUP_SECRET_ACCESS_KEY',
      ] as const
      for (const name of offsite.filter((key) => env[key] === undefined)) {
        ctx.addIssue({ code: 'custom', path: [name], message: 'bị thiếu: sao lưu ngoài máy' })
      }
    }
    const samples = {
      JWT_SECRET: SAMPLE_JWT_SECRET,
      VNPAY_TMN_CODE: SAMPLE_VNPAY_TMN_CODE,
      VNPAY_HASH_SECRET: SAMPLE_VNPAY_HASH_SECRET,
    }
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

/** Hạn trả của đơn online, tính từ lúc đặt (BR-14). */
export const PAYMENT_TTL_MS = durationToMs(config.PAYMENT_TTL)
export const PAYMENT_LOOKUP_GRACE_MS = durationToMs(config.PAYMENT_LOOKUP_GRACE)

export const SHIPPING_FEES = shippingFees(config.SHIPPING_FEE_STANDARD, config.SHIPPING_FEE_EXPRESS)

export const VNPAY_MERCHANT = {
  paymentUrl: config.VNPAY_PAYMENT_URL,
  tmnCode: config.VNPAY_TMN_CODE,
  hashSecret: config.VNPAY_HASH_SECRET,
}

/** Đủ mọi biến thì trả về cả nhóm, thiếu một biến là tính năng tắt. */
function allOrNothing<T extends Record<string, string | undefined>>(settings: T) {
  const complete = Object.values(settings).every((value) => value !== undefined)
  // Vừa kiểm đủ mọi trường ở dòng trên
  return complete ? (settings as Record<keyof T, string>) : null
}

export const IMAGE_STORAGE = allOrNothing({
  accountId: config.R2_ACCOUNT_ID,
  bucket: config.R2_BUCKET_IMAGES,
  accessKeyId: config.R2_ACCESS_KEY_ID,
  secretAccessKey: config.R2_SECRET_ACCESS_KEY,
  publicUrl: config.IMAGE_PUBLIC_URL?.replace(/\/+$/, ''),
})

export const BACKUP_STORAGE = allOrNothing({
  accountId: config.R2_ACCOUNT_ID,
  bucket: config.R2_BUCKET_BACKUPS,
  accessKeyId: config.R2_BACKUP_ACCESS_KEY_ID,
  secretAccessKey: config.R2_BACKUP_SECRET_ACCESS_KEY,
})
