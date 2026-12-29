import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import {
  usePromoMutations,
  type PromoCode,
  type PromoInput,
} from '@/features/admin/api/admin-promo-api.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'
import { parseInteger } from '@/utils/parse-integer.ts'

/** Ngăn thêm hoặc sửa mã giảm giá (FR-ADM-11, BR-24); không có `promo` là thêm mới. */
export function PromoCodeSheet({ promo, onClose }: { promo?: PromoCode; onClose: () => void }) {
  const { create, update } = usePromoMutations()
  const { formRef, errors, saving, submit } = useFormSubmit(async (input: PromoInput) => {
    if (promo === undefined) await create.mutateAsync(input)
    else await update.mutateAsync(changesOf(promo, input))
    onClose()
  })
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit(readPromo(new FormData(event.currentTarget)))
  }
  return (
    <Sheet
      title={promo ? `Sửa mã ${promo.code}` : 'Thêm mã giảm giá'}
      onClose={onClose}
      footer={
        <Button type="submit" form="promo-form" className="w-full" disabled={saving}>
          {promo ? 'Lưu thay đổi' : 'Tạo mã'}
        </Button>
      }
    >
      <form id="promo-form" ref={formRef} noValidate onSubmit={onSubmit} className="space-y-5 py-5">
        <FormAlert message={errors.form} />
        <PromoFields promo={promo} errors={errors.fields} />
      </form>
    </Sheet>
  )
}

function PromoFields({
  promo,
  errors,
}: {
  promo: PromoCode | undefined
  errors: Partial<Record<string, string>>
}) {
  return (
    <>
      {/* Đơn cũ ghi mã theo chữ nên không đổi được mã */}
      {!promo && <TextField label="Mã" name="code" maxLength={20} error={errors['code']} />}
      <TextField
        label="Giảm (%)"
        name="percent"
        type="text"
        inputMode="numeric"
        defaultValue={promo?.percent}
        error={errors['percent']}
      />
      <TextField
        label="Số lượt"
        name="maxUses"
        type="text"
        inputMode="numeric"
        defaultValue={promo?.maxUses}
        error={errors['maxUses']}
      />
      <TextField
        label="Lượt mỗi khách"
        name="perUserLimit"
        type="text"
        inputMode="numeric"
        hint="Để trống là không giới hạn."
        defaultValue={promo?.perUserLimit ?? ''}
        error={errors['perUserLimit']}
      />
      <TextField
        label="Hết hạn sau ngày"
        name="expiresAt"
        type="date"
        defaultValue={promo && vietnamDate(promo.expiresAt)}
        error={errors['expiresAt']}
      />
    </>
  )
}

/** Ô trống gửi giá trị sai để API báo lỗi ở đúng ô. */
function readPromo(data: FormData): PromoInput {
  const day = readText(data, 'expiresAt')
  const perUser = readText(data, 'perUserLimit')
  return {
    code: readText(data, 'code').toUpperCase(),
    percent: parseInteger(readText(data, 'percent')),
    maxUses: parseInteger(readText(data, 'maxUses')),
    perUserLimit: perUser === '' ? null : parseInteger(perUser),
    // Hết ngày theo giờ Việt Nam
    expiresAt: day === '' ? '' : `${day}T23:59:59+07:00`,
  }
}

const vietnamDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

/** Ngày giữ nguyên thì không gửi, để không làm lệch giờ hết hạn đang có. */
function changesOf(promo: PromoCode, { percent, maxUses, perUserLimit, expiresAt }: PromoInput) {
  const sameDay = expiresAt !== '' && expiresAt.startsWith(vietnamDate(promo.expiresAt))
  return {
    id: promo.id,
    version: promo.version,
    percent,
    maxUses,
    ...(perUserLimit !== promo.perUserLimit && { perUserLimit }),
    ...(!sameDay && { expiresAt }),
  }
}
