// Dáng chung của `TextField` và `Select`, để hai loại ô nhập đặt cạnh nhau trông như một
/** Cao 56 px ở trang khách, 48 px ở trang quản trị (`--field-height`, index.css). */
export const FIELD_CLASS =
  'block h-(--field-height) w-full rounded-lg border border-neutral-300 bg-white px-4 text-(length:--control-text) placeholder:text-neutral-500 hover:border-ink aria-invalid:border-[1.5px] aria-invalid:border-danger disabled:border-neutral-200 disabled:bg-neutral-100 disabled:text-neutral-500 motion-safe:transition-colors'

export const LABEL_CLASS = 'block text-sm font-medium'

export const FIELD_ERROR_CLASS = 'text-sm text-danger'
