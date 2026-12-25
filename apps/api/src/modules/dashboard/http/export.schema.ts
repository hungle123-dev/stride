import { z } from 'zod'
import { addDays } from '../../../shared/models/vietnam-day.ts'

const day = z.iso.date('Ngày dạng YYYY-MM-DD')

export const exportRangeQuerySchema = z
  .strictObject({ from: day, to: day })
  .refine(({ from, to }) => from <= to, { path: ['to'], message: 'Phải từ ngày bắt đầu trở đi' })
  .refine(({ from, to }) => to <= addDays(from, 365), {
    path: ['to'],
    message: 'Mỗi lần xuất tối đa một năm',
  })

export type ExportRangeQuery = z.output<typeof exportRangeQuerySchema>
