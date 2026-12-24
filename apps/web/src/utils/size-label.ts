/** Giữ nguyên mã size trong bộ lọc và payload, chỉ dịch khi hiển thị. */
export function sizeLabel(value: string, prefix = ''): string {
  return value === 'ONE_SIZE' ? 'Một cỡ' : prefix + value
}
