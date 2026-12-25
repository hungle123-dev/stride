import type { Province } from '@/features/account/api/regions-api.ts'

/** Vài tỉnh, phường thật của `public/dia-gioi/`, đủ cho form địa chỉ. */
export const REGIONS: Province[] = [
  { name: 'Thành phố Hà Nội', wards: ['Phường Ba Đình', 'Phường Ngọc Hà'] },
  { name: 'Thành phố Hồ Chí Minh', wards: ['Phường Bến Thành', 'Phường Sài Gòn'] },
]
