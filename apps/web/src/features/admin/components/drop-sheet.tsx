import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import {
  useDropMutations,
  type AdminDrop,
  type DropInput,
} from '@/features/admin/api/admin-drops-api.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { useNow } from '@/hooks/use-now.ts'
import { readText } from '@/utils/form-data.ts'
import { DropColorwayField } from './drop-colorway-field.tsx'

/** Ngăn tạo đợt hoặc đổi giờ (FR-DROP-01); không có `drop` là tạo mới. */
export function DropSheet({ drop, onClose }: { drop?: AdminDrop; onClose: () => void }) {
  const { create, update } = useDropMutations()
  const { formRef, errors, saving, submit } = useFormSubmit(async (input: DropInput) => {
    if (drop === undefined) await create.mutateAsync(input)
    else {
      const changes = changesOf(drop, input)
      if (Object.keys(changes).length > 0) await update.mutateAsync({ id: drop.id, ...changes })
    }
    onClose()
  })
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit(readDrop(new FormData(event.currentTarget)))
  }
  const now = useNow(60_000)
  const opened = drop !== undefined && Date.parse(drop.opensAt) <= now
  return (
    <Sheet
      title={drop ? `Đổi giờ đợt ${drop.colorway.styleCode}` : 'Tạo đợt mở bán'}
      onClose={onClose}
      footer={
        <Button type="submit" form="drop-form" className="w-full" disabled={saving}>
          {drop ? 'Lưu thay đổi' : 'Tạo đợt'}
        </Button>
      }
    >
      <form id="drop-form" ref={formRef} noValidate onSubmit={onSubmit} className="space-y-5 py-5">
        <FormAlert message={errors.form} />
        {!drop && <DropColorwayField error={errors.fields['colorwayId']} />}
        <TextField
          label="Giờ mở (giờ Việt Nam)"
          name="opensAt"
          type="datetime-local"
          defaultValue={drop && localValue(drop.opensAt)}
          disabled={opened}
          error={errors.fields['opensAt']}
        />
        <TextField
          label="Giờ đóng (giờ Việt Nam)"
          name="endsAt"
          type="datetime-local"
          defaultValue={drop && localValue(drop.endsAt)}
          error={errors.fields['endsAt']}
        />
      </form>
    </Sheet>
  )
}

/** Giá trị của ô `datetime-local` theo giờ Việt Nam. */
const localValue = (iso: string) =>
  new Date(iso)
    .toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
    .slice(0, 16)
    .replace(' ', 'T')

/** Ô trống hoặc bị khoá gửi chuỗi rỗng: API báo lỗi ở đúng ô. */
function readDrop(data: FormData): DropInput {
  const moment = (name: string) => {
    const value = readText(data, name)
    return value === '' ? '' : `${value}:00+07:00`
  }
  return {
    colorwayId: readText(data, 'colorwayId'),
    opensAt: moment('opensAt'),
    endsAt: moment('endsAt'),
  }
}

/** Chỉ gửi giờ đã đổi: giờ giữ nguyên thì không bị làm tròn xuống phút. */
function changesOf(drop: AdminDrop, { opensAt, endsAt }: DropInput) {
  const changed = (next: string, now: string) => next !== '' && !next.startsWith(localValue(now))
  return {
    ...(changed(opensAt, drop.opensAt) && { opensAt }),
    ...(changed(endsAt, drop.endsAt) && { endsAt }),
  }
}
