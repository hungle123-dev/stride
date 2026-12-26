import { TextField } from '@/components/forms/text-field.tsx'

/** Nơi nhận tiền hoàn của đơn COD (BR-28); trình duyệt tự kiểm ô trống và dạng số. */
export function BankAccountFields() {
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-semibold">Tài khoản nhận tiền hoàn</legend>
      <TextField label="Ngân hàng" name="bank" required maxLength={100} />
      <TextField
        label="Số tài khoản"
        name="number"
        inputMode="numeric"
        required
        pattern="[0-9]{6,20}"
        title="6 đến 20 chữ số"
        autoComplete="off"
      />
      <TextField label="Chủ tài khoản" name="holder" required maxLength={100} />
    </fieldset>
  )
}
