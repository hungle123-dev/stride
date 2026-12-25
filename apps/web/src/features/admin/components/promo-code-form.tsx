import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Card } from '@/components/display/card.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { usePromoMutations, type PromoInput } from '@/features/admin/api/admin-promo-api.ts'
import { useFormSubmit } from '@/hooks/use-form-submit.ts'
import { readText } from '@/utils/form-data.ts'

/** Tạo mã giảm giá (FR-ADM-11, BR-24). */
export function PromoCodeForm() {
  const { create } = usePromoMutations()
  const { formRef, errors, saving, submit } = useFormSubmit((input: PromoInput) =>
    create.mutateAsync(input),
  )
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit(readPromo(new FormData(event.currentTarget)))
  }
  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">Thêm mã</h2>
      <form
        // Tạo xong thì form về trống
        key={create.data?.id}
        ref={formRef}
        noValidate
        onSubmit={onSubmit}
        className="space-y-4"
      >
        <FormAlert message={errors.form} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
        </div>
        <Button type="submit" disabled={saving}>
          Thêm mã
        </Button>
      </form>
    </Card>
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
