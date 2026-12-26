import { z } from 'zod'
import { idParams, nonEmptyPatch } from '../../../shared/http/params.schema.ts'

const moment = z.iso
  .datetime({ offset: true, error: 'Thời điểm phải theo dạng ISO 8601' })
  .transform((value) => new Date(value))

export const createDropSchema = z
  .strictObject({ colorwayId: z.uuid('Phối màu không hợp lệ'), opensAt: moment, endsAt: moment })
  .refine((drop) => drop.endsAt > drop.opensAt, {
    path: ['endsAt'],
    message: 'Giờ đóng phải sau giờ mở',
  })

export type CreateDropInput = z.output<typeof createDropSchema>

export const updateDropSchema = nonEmptyPatch(
  z.strictObject({ opensAt: moment.optional(), endsAt: moment.optional() }),
)

export type UpdateDropInput = z.output<typeof updateDropSchema>

export const dropIdSchema = idParams('Mã đợt mở bán không hợp lệ')
