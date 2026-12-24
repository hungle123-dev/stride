import { z } from 'zod'

export const dashboardQuerySchema = z.strictObject({
  days: z.enum(['7', '14', '30'], 'Chọn 7, 14 hoặc 30 ngày').default('7').transform(Number),
})
