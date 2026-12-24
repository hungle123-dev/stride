import type { FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Disclosure } from '@/components/display/disclosure.tsx'
import { TextInput } from '@/components/forms/text-input.tsx'
import { readText } from '@/utils/form-data.ts'

interface PromoCodeFieldProps {
  code: string
  rejected: string | null
  onApply: (code: string) => void
}

/** Mục "Mã ưu đãi" trong tóm tắt đơn (FR-ORD-13). */
export function PromoCodeField({ code, rejected, onApply }: PromoCodeFieldProps) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onApply(readText(new FormData(event.currentTarget), 'promoCode').toUpperCase())
  }
  return (
    <Disclosure title="Mã ưu đãi" open={code !== ''}>
      <form onSubmit={submit} className="flex gap-2">
        <TextInput
          key={code}
          name="promoCode"
          aria-label="Mã ưu đãi"
          defaultValue={code}
          maxLength={20}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary">
          Áp dụng
        </Button>
      </form>
      {rejected && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {rejected}
        </p>
      )}
      {code !== '' && (
        <Button variant="link" onClick={() => onApply('')} className="mt-2">
          Bỏ mã
        </Button>
      )}
    </Disclosure>
  )
}
