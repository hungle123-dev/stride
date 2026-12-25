import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import { usePromoMutations, type PromoInput } from '@/features/admin/api/admin-promo-api.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'

/** Ngăn tạo mã giảm giá (FR-ADM-11, BR-24). */
export function PromoCodeSheet({ onClose }: { onClose: () => void }) {
  const { create } = usePromoMutations()
  const { formRef, errors, saving, submit } = useFormSubmit(async (input: PromoInput) => {
    await create.mutateAsync(input)
    onClose()
  })
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit(readPromo(new FormData(event.currentTarget)))
  }
  return (
    <Sheet
      title="Thêm mã giảm giá"
      onClose={onClose}
      footer={
        <Button type="submit" form="promo-form" className="w-full" disabled={saving}>
          Tạo mã
        </Button>
      }
    >
      <form id="promo-form" ref={formRef} noValidate onSubmit={onSubmit} className="space-y-5 py-5">
        <FormAlert message={errors.form} />
        <TextField label="Mã" name="code" maxLength={20} error={errors.fields['code']} />
        <TextField
          label="Giảm (%)"
          name="percent"
          type="number"
          min={1}
          max={90}
          error={errors.fields['percent']}
        />
        <TextField
          label="Số lượt"
          name="maxUses"
          type="number"
          min={1}
          error={errors.fields['maxUses']}
        />
        <TextField
          label="Hết hạn sau ngày"
          name="expiresAt"
          type="date"
          error={errors.fields['expiresAt']}
        />
      </form>
    </Sheet>
  )
}

/** Ô trống gửi giá trị sai để API báo lỗi ở đúng ô. */
function readPromo(data: FormData): PromoInput {
  const day = readText(data, 'expiresAt')
  return {
    code: readText(data, 'code').toUpperCase(),
    percent: Number(readText(data, 'percent')),
    maxUses: Number(readText(data, 'maxUses')),
    // Hết ngày theo giờ Việt Nam
    expiresAt: day === '' ? '' : `${day}T23:59:59+07:00`,
  }
}
