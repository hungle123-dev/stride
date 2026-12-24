import { COLOR_SWATCHES } from '@/utils/color-swatches.ts'

/** Ô màu của một nhóm màu; màu chỉ để nhìn, tên màu do chữ bên cạnh đọc. */
export function Swatch({
  color,
  className = '',
}: {
  color: string | undefined
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      className={`border border-neutral-300 ${className}`}
      style={{ background: COLOR_SWATCHES[color ?? ''] ?? 'var(--color-neutral-200)' }}
    />
  )
}
