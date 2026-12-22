// Dữ liệu gốc của seed: docs/04-database.md mục 7. Sửa ở đây rồi chạy lại `pnpm db:seed`.

export type GenderCode = 'MEN' | 'WOMEN' | 'KIDS' | 'UNISEX'
export type ColorCode =
  | 'BLACK'
  | 'WHITE'
  | 'GREY'
  | 'RED'
  | 'BLUE'
  | 'GREEN'
  | 'YELLOW'
  | 'ORANGE'
  | 'PINK'
  | 'PURPLE'
  | 'BROWN'
  | 'MULTI'
export type SizeSystem = 'shoe' | 'kids-shoe' | 'apparel' | 'sock' | 'one-size'

export interface CategoryNode {
  slug: string
  name: string
  children?: readonly CategoryNode[]
}

export const CATEGORY_TREE: readonly CategoryNode[] = [
  {
    slug: 'giay',
    name: 'Giày',
    children: [
      { slug: 'giay-lifestyle', name: 'Lifestyle' },
      { slug: 'giay-chay-bo', name: 'Chạy bộ' },
      { slug: 'giay-bong-da', name: 'Bóng đá' },
      { slug: 'giay-bong-ro', name: 'Bóng rổ' },
      { slug: 'giay-tap-luyen', name: 'Tập luyện' },
    ],
  },
  {
    slug: 'quan-ao',
    name: 'Quần áo',
    children: [
      { slug: 'ao', name: 'Áo' },
      { slug: 'quan-short', name: 'Quần short' },
      { slug: 'quan-dai-legging', name: 'Quần dài & legging' },
      { slug: 'ao-khoac', name: 'Áo khoác' },
      { slug: 'hoodie', name: 'Hoodie' },
    ],
  },
  {
    slug: 'phu-kien',
    name: 'Phụ kiện',
    children: [
      { slug: 'balo-tui', name: 'Balo & túi' },
      { slug: 'tat', name: 'Tất' },
      { slug: 'mu', name: 'Mũ' },
    ],
  },
]

export const SPORTS = [
  { slug: 'chay-bo', name: 'Chạy bộ' },
  { slug: 'tap-gym', name: 'Tập gym' },
  { slug: 'bong-da', name: 'Bóng đá' },
  { slug: 'bong-ro', name: 'Bóng rổ' },
  { slug: 'yoga', name: 'Yoga' },
  { slug: 'tennis', name: 'Tennis' },
] as const

export type SportSlug = (typeof SPORTS)[number]['slug']

export interface ProductLine {
  /** Tiền tố mã style, ví dụ SR2 → SR2-001, SR2-002. */
  code: string
  name: string
  category: string
  gender: GenderCode
  sports: readonly SportSlug[]
  /** Giá gốc, VND. */
  price: number
  sizes: SizeSystem
}

export const PRODUCT_LINES: readonly ProductLine[] = [
  // Giày chạy bộ
  {
    code: 'SR2',
    name: 'Stride Pace Runner 2',
    category: 'giay-chay-bo',
    gender: 'MEN',
    sports: ['chay-bo'],
    price: 3_290_000,
    sizes: 'shoe',
  },
  {
    code: 'SRW',
    name: 'Stride Pace Runner 2',
    category: 'giay-chay-bo',
    gender: 'WOMEN',
    sports: ['chay-bo'],
    price: 3_290_000,
    sizes: 'shoe',
  },
  {
    code: 'SAF',
    name: 'Stride AirFlow',
    category: 'giay-chay-bo',
    gender: 'MEN',
    sports: ['chay-bo'],
    price: 4_190_000,
    sizes: 'shoe',
  },
  {
    code: 'SAW',
    name: 'Stride AirFlow',
    category: 'giay-chay-bo',
    gender: 'WOMEN',
    sports: ['chay-bo'],
    price: 4_190_000,
    sizes: 'shoe',
  },
  {
    code: 'STR',
    name: 'Stride Trail Grip',
    category: 'giay-chay-bo',
    gender: 'UNISEX',
    sports: ['chay-bo'],
    price: 3_790_000,
    sizes: 'shoe',
  },
  {
    code: 'SKR',
    name: 'Stride Kids Runner',
    category: 'giay-chay-bo',
    gender: 'KIDS',
    sports: ['chay-bo'],
    price: 1_590_000,
    sizes: 'kids-shoe',
  },
  // Giày lifestyle
  {
    code: 'SCL',
    name: 'Stride Court Classic',
    category: 'giay-lifestyle',
    gender: 'UNISEX',
    sports: [],
    price: 2_490_000,
    sizes: 'shoe',
  },
  {
    code: 'SRT',
    name: 'Stride Retro 86',
    category: 'giay-lifestyle',
    gender: 'MEN',
    sports: [],
    price: 2_890_000,
    sizes: 'shoe',
  },
  {
    code: 'SRF',
    name: 'Stride Retro 86',
    category: 'giay-lifestyle',
    gender: 'WOMEN',
    sports: [],
    price: 2_890_000,
    sizes: 'shoe',
  },
  {
    code: 'SSL',
    name: 'Stride Slip Easy',
    category: 'giay-lifestyle',
    gender: 'UNISEX',
    sports: [],
    price: 1_890_000,
    sizes: 'shoe',
  },
  {
    code: 'SKC',
    name: 'Stride Kids Court',
    category: 'giay-lifestyle',
    gender: 'KIDS',
    sports: [],
    price: 1_290_000,
    sizes: 'kids-shoe',
  },
  // Giày bóng đá
  {
    code: 'SFG',
    name: 'Stride Striker FG',
    category: 'giay-bong-da',
    gender: 'MEN',
    sports: ['bong-da'],
    price: 3_590_000,
    sizes: 'shoe',
  },
  {
    code: 'STF',
    name: 'Stride Striker TF',
    category: 'giay-bong-da',
    gender: 'MEN',
    sports: ['bong-da'],
    price: 2_390_000,
    sizes: 'shoe',
  },
  {
    code: 'SFK',
    name: 'Stride Striker Kids',
    category: 'giay-bong-da',
    gender: 'KIDS',
    sports: ['bong-da'],
    price: 1_390_000,
    sizes: 'kids-shoe',
  },
  // Giày bóng rổ
  {
    code: 'SHC',
    name: 'Stride Hoop Court',
    category: 'giay-bong-ro',
    gender: 'MEN',
    sports: ['bong-ro'],
    price: 3_990_000,
    sizes: 'shoe',
  },
  {
    code: 'SHL',
    name: 'Stride Hoop Low',
    category: 'giay-bong-ro',
    gender: 'UNISEX',
    sports: ['bong-ro'],
    price: 3_190_000,
    sizes: 'shoe',
  },
  // Giày tập luyện
  {
    code: 'STX',
    name: 'Stride Train X',
    category: 'giay-tap-luyen',
    gender: 'MEN',
    sports: ['tap-gym'],
    price: 2_790_000,
    sizes: 'shoe',
  },
  {
    code: 'STW',
    name: 'Stride Train X',
    category: 'giay-tap-luyen',
    gender: 'WOMEN',
    sports: ['tap-gym'],
    price: 2_790_000,
    sizes: 'shoe',
  },
  {
    code: 'SCT',
    name: 'Stride Court Ace',
    category: 'giay-tap-luyen',
    gender: 'UNISEX',
    sports: ['tennis'],
    price: 2_990_000,
    sizes: 'shoe',
  },
  // Áo
  {
    code: 'ADF',
    name: 'Áo thun Stride Dri-Fit',
    category: 'ao',
    gender: 'MEN',
    sports: ['chay-bo', 'tap-gym'],
    price: 690_000,
    sizes: 'apparel',
  },
  {
    code: 'ADW',
    name: 'Áo thun Stride Dri-Fit',
    category: 'ao',
    gender: 'WOMEN',
    sports: ['chay-bo', 'tap-gym'],
    price: 690_000,
    sizes: 'apparel',
  },
  {
    code: 'ATK',
    name: 'Áo ba lỗ Stride Tank',
    category: 'ao',
    gender: 'MEN',
    sports: ['tap-gym'],
    price: 490_000,
    sizes: 'apparel',
  },
  {
    code: 'ABR',
    name: 'Áo bra thể thao Stride Support',
    category: 'ao',
    gender: 'WOMEN',
    sports: ['tap-gym', 'yoga'],
    price: 790_000,
    sizes: 'apparel',
  },
  {
    code: 'AJF',
    name: 'Áo đấu Stride Club',
    category: 'ao',
    gender: 'MEN',
    sports: ['bong-da'],
    price: 890_000,
    sizes: 'apparel',
  },
  {
    code: 'APL',
    name: 'Áo polo Stride Court',
    category: 'ao',
    gender: 'MEN',
    sports: ['tennis'],
    price: 990_000,
    sizes: 'apparel',
  },
  {
    code: 'AKD',
    name: 'Áo thun Stride Kids',
    category: 'ao',
    gender: 'KIDS',
    sports: [],
    price: 390_000,
    sizes: 'apparel',
  },
  {
    code: 'ALS',
    name: 'Áo dài tay Stride Layer',
    category: 'ao',
    gender: 'UNISEX',
    sports: ['chay-bo'],
    price: 890_000,
    sizes: 'apparel',
  },
  // Quần short
  {
    code: 'QSR',
    name: 'Quần short Stride Run 5"',
    category: 'quan-short',
    gender: 'MEN',
    sports: ['chay-bo'],
    price: 650_000,
    sizes: 'apparel',
  },
  {
    code: 'QSW',
    name: 'Quần short Stride Run 3"',
    category: 'quan-short',
    gender: 'WOMEN',
    sports: ['chay-bo'],
    price: 650_000,
    sizes: 'apparel',
  },
  {
    code: 'QSG',
    name: 'Quần short Stride Gym 7"',
    category: 'quan-short',
    gender: 'MEN',
    sports: ['tap-gym'],
    price: 590_000,
    sizes: 'apparel',
  },
  {
    code: 'QSB',
    name: 'Quần short Stride Hoop',
    category: 'quan-short',
    gender: 'MEN',
    sports: ['bong-ro'],
    price: 750_000,
    sizes: 'apparel',
  },
  {
    code: 'QSF',
    name: 'Quần short Stride Club',
    category: 'quan-short',
    gender: 'UNISEX',
    sports: ['bong-da'],
    price: 450_000,
    sizes: 'apparel',
  },
  // Quần dài và legging
  {
    code: 'QLG',
    name: 'Legging Stride Sculpt',
    category: 'quan-dai-legging',
    gender: 'WOMEN',
    sports: ['yoga', 'tap-gym'],
    price: 1_090_000,
    sizes: 'apparel',
  },
  {
    code: 'QJG',
    name: 'Quần jogger Stride Tech',
    category: 'quan-dai-legging',
    gender: 'MEN',
    sports: ['tap-gym'],
    price: 1_290_000,
    sizes: 'apparel',
  },
  {
    code: 'QJW',
    name: 'Quần jogger Stride Tech',
    category: 'quan-dai-legging',
    gender: 'WOMEN',
    sports: ['tap-gym'],
    price: 1_290_000,
    sizes: 'apparel',
  },
  {
    code: 'QTR',
    name: 'Quần chạy Stride Thermal',
    category: 'quan-dai-legging',
    gender: 'UNISEX',
    sports: ['chay-bo'],
    price: 1_190_000,
    sizes: 'apparel',
  },
  // Áo khoác
  {
    code: 'KWR',
    name: 'Áo khoác gió Stride Windrunner',
    category: 'ao-khoac',
    gender: 'MEN',
    sports: ['chay-bo'],
    price: 1_890_000,
    sizes: 'apparel',
  },
  {
    code: 'KWW',
    name: 'Áo khoác gió Stride Windrunner',
    category: 'ao-khoac',
    gender: 'WOMEN',
    sports: ['chay-bo'],
    price: 1_890_000,
    sizes: 'apparel',
  },
  {
    code: 'KPF',
    name: 'Áo khoác phao Stride Puffer',
    category: 'ao-khoac',
    gender: 'UNISEX',
    sports: [],
    price: 2_990_000,
    sizes: 'apparel',
  },
  {
    code: 'KTR',
    name: 'Áo khoác Stride Track',
    category: 'ao-khoac',
    gender: 'MEN',
    sports: ['bong-da'],
    price: 1_490_000,
    sizes: 'apparel',
  },
  // Hoodie
  {
    code: 'HFL',
    name: 'Hoodie Stride Fleece',
    category: 'hoodie',
    gender: 'UNISEX',
    sports: [],
    price: 1_390_000,
    sizes: 'apparel',
  },
  {
    code: 'HZP',
    name: 'Hoodie khoá kéo Stride Zip',
    category: 'hoodie',
    gender: 'MEN',
    sports: ['tap-gym'],
    price: 1_490_000,
    sizes: 'apparel',
  },
  {
    code: 'HCR',
    name: 'Hoodie crop Stride Studio',
    category: 'hoodie',
    gender: 'WOMEN',
    sports: ['yoga'],
    price: 1_290_000,
    sizes: 'apparel',
  },
  {
    code: 'HKD',
    name: 'Hoodie Stride Kids',
    category: 'hoodie',
    gender: 'KIDS',
    sports: [],
    price: 790_000,
    sizes: 'apparel',
  },
  // Phụ kiện
  {
    code: 'BBP',
    name: 'Balo Stride Commuter 25L',
    category: 'balo-tui',
    gender: 'UNISEX',
    sports: [],
    price: 1_190_000,
    sizes: 'one-size',
  },
  {
    code: 'BDF',
    name: 'Túi trống Stride Duffel',
    category: 'balo-tui',
    gender: 'UNISEX',
    sports: ['tap-gym'],
    price: 990_000,
    sizes: 'one-size',
  },
  {
    code: 'BWB',
    name: 'Túi đeo hông Stride Run Belt',
    category: 'balo-tui',
    gender: 'UNISEX',
    sports: ['chay-bo'],
    price: 390_000,
    sizes: 'one-size',
  },
  {
    code: 'TCR',
    name: 'Tất cổ cao Stride Crew (3 đôi)',
    category: 'tat',
    gender: 'UNISEX',
    sports: ['tap-gym', 'bong-ro'],
    price: 290_000,
    sizes: 'sock',
  },
  {
    code: 'TRN',
    name: 'Tất chạy Stride No-Show',
    category: 'tat',
    gender: 'UNISEX',
    sports: ['chay-bo'],
    price: 250_000,
    sizes: 'sock',
  },
  {
    code: 'MCP',
    name: 'Mũ lưỡi trai Stride Club Cap',
    category: 'mu',
    gender: 'UNISEX',
    sports: [],
    price: 490_000,
    sizes: 'one-size',
  },
  {
    code: 'MRN',
    name: 'Mũ chạy bộ Stride AeroBill',
    category: 'mu',
    gender: 'UNISEX',
    sports: ['chay-bo'],
    price: 590_000,
    sizes: 'one-size',
  },
]

/** Phối màu dùng xoay vòng cho mọi dòng sản phẩm. */
export const PALETTE: readonly { name: string; colors: readonly ColorCode[] }[] = [
  { name: 'Đen/Trắng', colors: ['BLACK', 'WHITE'] },
  { name: 'Trắng/Xám', colors: ['WHITE', 'GREY'] },
  { name: 'Xanh navy', colors: ['BLUE'] },
  { name: 'Đỏ/Đen', colors: ['RED', 'BLACK'] },
  { name: 'Xanh lá', colors: ['GREEN'] },
  { name: 'Cam/Trắng', colors: ['ORANGE', 'WHITE'] },
  { name: 'Hồng phấn', colors: ['PINK'] },
  { name: 'Tím/Đen', colors: ['PURPLE', 'BLACK'] },
  { name: 'Nâu đất', colors: ['BROWN'] },
  { name: 'Vàng chanh', colors: ['YELLOW'] },
  { name: 'Xám than', colors: ['GREY', 'BLACK'] },
  { name: 'Nhiều màu', colors: ['MULTI'] },
]

const APPAREL = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const
const APPAREL_ORDER: Record<string, number> = { XS: 10, S: 20, M: 30, L: 40, XL: 50, XXL: 60 }

function shoeSizes(from: number, to: number, step: number): string[] {
  const sizes: string[] = []
  for (let size = from; size <= to; size += step) sizes.push(String(size))
  return sizes
}

/** Danh sách size theo hệ size và giới tính (04-database mục 3.1). */
export function sizesFor(system: SizeSystem, gender: GenderCode): string[] {
  switch (system) {
    case 'shoe':
      if (gender === 'WOMEN') return shoeSizes(35.5, 42, 0.5)
      if (gender === 'MEN') return shoeSizes(39, 46, 0.5)
      return shoeSizes(36, 46, 0.5)
    case 'kids-shoe':
      return shoeSizes(28, 35, 1)
    case 'apparel':
      return [...APPAREL]
    case 'sock':
      return ['S', 'M', 'L']
    case 'one-size':
      return ['ONE_SIZE']
  }
}

/** Thứ tự sắp xếp size: "40" < "40.5"; "S" < "M"; ONE_SIZE = 0. */
export function sizeOrder(size: string): number {
  if (size === 'ONE_SIZE') return 0
  const apparel = APPAREL_ORDER[size]
  if (apparel !== undefined) return apparel
  return Math.round(Number(size) * 10)
}
