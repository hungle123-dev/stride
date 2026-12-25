import { z } from 'zod'

export const stockAlertSchema = z.strictObject({ skuId: z.uuid('Mã size không hợp lệ') })
