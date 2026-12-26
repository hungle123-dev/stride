import { Prisma } from '../../generated/prisma/client.ts'
import { AppError } from '../infra/app-error.ts'
import { prisma } from '../infra/prisma.ts'

/** Client trong một transaction; repository nhận nó qua tham số `db`, mặc định là `prisma`. */
export type Db = Prisma.TransactionClient

/**
 * Dữ liệu sửa một phần: trường vắng hoặc `undefined` thì Prisma giữ nguyên cột. Khai rõ `undefined`
 * vì đầu ra Zod của trường tuỳ chọn có `undefined` (exactOptionalPropertyTypes).
 */
export type Changes<T> = { [K in keyof T]?: T[K] | undefined }

type Defined<T> = { [K in keyof T]?: Exclude<T[K], undefined> }

/** Bỏ các khoá `undefined` để đưa `Changes<T>` vào `data` của Prisma. */
export function definedOnly<T extends object>(changes: T): Defined<T> {
  // Object.fromEntries trả về kiểu rộng; bộ lọc ngay trên bảo đảm không còn giá trị `undefined`
  return Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  ) as Defined<T>
}

/**
 * Service quyết định ranh giới transaction (03-architecture mục 3) nhưng không chạm Prisma:
 * nó gọi hàm này rồi truyền `tx` vào các repository. `work` ném lỗi thì mọi thay đổi rollback.
 */
export async function runInTransaction<T>(work: (tx: Db) => Promise<T>): Promise<T> {
  try {
    return await prisma.$transaction(work, TRANSACTION_LIMITS)
  } catch (error) {
    // P2028: hết thời gian chờ kết nối hay chờ khoá. Quá tải chứ không phải lỗi của app
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2028') {
      throw error
    }
    throw new AppError('SERVICE_UNAVAILABLE', {
      detail: 'Hệ thống đang quá tải. Hãy thử lại sau ít giây.',
      headers: { 'Retry-After': '5' },
      cause: error,
    })
  }
}

/**
 * Mặc định của Prisma là chờ kết nối 2 giây, chạy tối đa 5 giây. Lúc nhiều khách cùng đặt
 * hàng (NFR-02), request phải xếp hàng chờ kết nối trong pool rồi chờ khoá dòng SKU, nên nới
 * thời gian chờ ra để giờ cao điểm không thành lỗi 500. Thời gian chạy vẫn có giới hạn, để một
 * transaction treo không giữ khoá mãi.
 */
const TRANSACTION_LIMITS = { maxWait: 10_000, timeout: 15_000 } as const

/** Một ràng buộc UNIQUE đã chặn lần ghi; `field` là trường ở API, service đổi thành `AppError`. */
export class UniqueViolationError<F extends string = string> extends Error {
  override name = 'UniqueViolationError'
  readonly field: F

  constructor(field: F) {
    super(`Unique violation on ${field}`)
    this.field = field
  }
}

/** Tên index mà PostgreSQL báo vi phạm, như adapter-pg đưa vào `meta` của lỗi P2002. */
function violatedIndex(error: Prisma.PrismaClientKnownRequestError): string | undefined {
  const cause = (error.meta?.['driverAdapterError'] as { cause?: unknown } | undefined)?.cause
  const constraint = (cause as { constraint?: { index?: unknown } } | undefined)?.constraint
  return typeof constraint?.index === 'string' ? constraint.index : undefined
}

/**
 * Chạy `write`; vi phạm một UNIQUE có trong `fields` (tên index → trường) thì ném
 * `UniqueViolationError(field)`. Đây là chỗ duy nhất kiểm mã P2002 (10-quy-uoc-code mục 2.3).
 * Index không có trong danh sách thì ném lại lỗi gốc, vì đó là lỗi không lường trước.
 */
export async function rethrowUniqueViolation<T, F extends string>(
  write: () => Promise<T>,
  fields: Readonly<Record<string, F>>,
): Promise<T> {
  try {
    return await write()
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
      throw error
    }
    const field = fields[violatedIndex(error) ?? '']
    if (field === undefined) throw error
    throw new UniqueViolationError(field)
  }
}
