import { z } from 'zod'

/**
 * Query của IPN VNPay: giữ các tham số `vnp_*` một giá trị. Không bao giờ báo 400, vì VNPay
 * chỉ hiểu `RspCode`; tham số thiếu hay lặp làm chữ ký sai và nhận `97` (ADR-0013).
 */
export const vnpayIpnQuerySchema = z
  .record(z.string(), z.unknown())
  .transform((query) =>
    Object.fromEntries(
      Object.entries(query).filter(
        (entry): entry is [string, string] =>
          entry[0].startsWith('vnp_') && typeof entry[1] === 'string',
      ),
    ),
  )
