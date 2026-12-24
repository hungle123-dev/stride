/** Cách sắp xếp danh sách đơn của nhân viên (FR-ADM-09). */
export const ADMIN_ORDER_SORTS = ['newest', 'oldest', 'total_desc', 'total_asc'] as const

export type AdminOrderSort = (typeof ADMIN_ORDER_SORTS)[number]
