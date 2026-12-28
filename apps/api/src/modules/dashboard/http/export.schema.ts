import { z } from 'zod'
import { day } from '../../../shared/http/date.schema.ts'
import { addDays } from '../../../shared/models/vietnam-day.ts'

export const exportRangeQuerySchema = z
  .strictObject({ from: day, to: day })
  .refine(({ from, to }) => from <= to, { path: ['to'], message: 'Phải từ ngày bắt đầu trở đi' })
  .refine(({ from, to }) => to <= addDays(from, 365), {
    path: ['to'],
    message: 'Mỗi lần xuất tối đa một năm',
  })

export type ExportRangeQuery = z.output<typeof exportRangeQuerySchema>
