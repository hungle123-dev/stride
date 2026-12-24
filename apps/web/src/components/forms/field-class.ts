// Dáng chung của `TextField` và `Select`, để hai loại ô nhập đặt cạnh nhau trông như một
const BOX =
  'block rounded-lg border border-neutral-300 bg-white text-(length:--control-text) font-normal placeholder:text-neutral-500 hover:border-ink aria-invalid:border-[1.5px] aria-invalid:border-danger disabled:border-neutral-200 disabled:bg-neutral-100 disabled:text-neutral-500 motion-safe:transition-colors'

/** Cao 56 px ở trang khách, 48 px ở trang quản trị (`--field-height`, index.css). */
export const FIELD_CLASS = `${BOX} h-(--field-height) w-full px-4`

/** Ô nhập nhỏ nằm trong bảng, cạnh nút (số tồn kho, giá): thấp hơn, chiều rộng do chỗ dùng đặt. */
export const INLINE_FIELD_CLASS = `${BOX} h-9 px-3`

/** Ô nhiều dòng (ghi chú, lý do huỷ, mô tả): cùng viền với ô nhập, cao theo `rows`. */
export const TEXTAREA_CLASS = `${BOX} w-full p-4`

export const LABEL_CLASS = 'block text-sm font-medium'

export const FIELD_ERROR_CLASS = 'text-sm text-danger'

/** Nhãn bọc một ô tích, dạng viên thuốc: môn thể thao, nhóm màu ở trang quản trị. */
export const PILL_CLASS =
  'inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-neutral-300 px-4 hover:border-ink has-checked:border-ink'
