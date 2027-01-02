import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import { sizeOrder } from '../../src/modules/catalog/models/size.ts'
import {
  CATEGORY_TREE,
  PALETTE,
  PRODUCT_LINES,
  sizesFor,
  SPORTS,
  type CategoryNode,
  type ProductLine,
} from './catalog-data.ts'
import { createRng, randomInt, seedId } from './deterministic.ts'
import { EXTRA_PRODUCT_LINES, type ExtraProductLine } from './extra-product-lines.ts'
import { describeProduct } from './product-copy.ts'
import { upsertRows, type Row, type TableSpec } from './upsert.ts'

export type SeedScale = 'default' | 'large'

/**
 * Mốc thời gian cố định của seed. Nhãn "Mới" (≤ 30 ngày, FR-CAT-09) tính từ mốc này,
 * nên sau một tháng sẽ không còn hàng "Mới": dời mốc nếu cần, test không dựa vào seed.
 */
const SEED_ANCHOR = new Date('2026-12-22T00:00:00.000Z')
type Rng = ReturnType<typeof createRng>
const DAY_MS = 86_400_000
const COLORWAYS_PER_PRODUCT = 3
const LARGE_COLORWAY_TARGET = 2000

const TABLES = {
  categories: {
    name: 'categories',
    columns: {
      id: 'uuid',
      parent_id: 'uuid',
      name: 'text',
      slug: 'text',
      position: 'int',
      created_at: 'timestamptz',
      updated_at: 'timestamptz',
    },
    conflict: ['id'],
  },
  sports: {
    name: 'sports',
    columns: {
      id: 'uuid',
      name: 'text',
      slug: 'text',
      position: 'int',
      created_at: 'timestamptz',
      updated_at: 'timestamptz',
    },
    conflict: ['id'],
  },
  products: {
    name: 'products',
    columns: {
      id: 'uuid',
      category_id: 'uuid',
      name: 'text',
      slug: 'text',
      description: 'text',
      gender: 'gender',
      attributes: 'jsonb',
      is_active: 'boolean',
      created_at: 'timestamptz',
      updated_at: 'timestamptz',
    },
    conflict: ['id'],
  },
  productSports: {
    name: 'product_sports',
    columns: { product_id: 'uuid', sport_id: 'uuid' },
    conflict: ['product_id', 'sport_id'],
  },
  colorways: {
    name: 'colorways',
    columns: {
      id: 'uuid',
      product_id: 'uuid',
      style_code: 'text',
      name: 'text',
      colors: 'color_family[]',
      price: 'int',
      sale_price: 'int',
      released_at: 'timestamptz',
      featured_rank: 'int',
      is_active: 'boolean',
      position: 'int',
      created_at: 'timestamptz',
      updated_at: 'timestamptz',
    },
    conflict: ['id'],
  },
  images: {
    name: 'product_images',
    columns: {
      id: 'uuid',
      colorway_id: 'uuid',
      url: 'text',
      alt: 'text',
      position: 'int',
      created_at: 'timestamptz',
      updated_at: 'timestamptz',
    },
    conflict: ['id'],
  },
  skus: {
    name: 'skus',
    columns: {
      id: 'uuid',
      colorway_id: 'uuid',
      size: 'text',
      size_order: 'int',
      stock: 'int',
      version: 'int',
      created_at: 'timestamptz',
      updated_at: 'timestamptz',
    },
    conflict: ['id'],
  },
} as const satisfies Record<string, TableSpec>

export interface CatalogRows {
  categories: Row[]
  sports: Row[]
  products: Row[]
  productSports: Row[]
  colorways: Row[]
  images: Row[]
  skus: Row[]
}

const timestamps = { created_at: SEED_ANCHOR.toISOString(), updated_at: SEED_ANCHOR.toISOString() }

function categoryRows(nodes: readonly CategoryNode[], parentId: string | null, out: Row[]): Row[] {
  nodes.forEach((node, position) => {
    const id = seedId(`category:${node.slug}`)
    out.push({ id, parent_id: parentId, name: node.name, slug: node.slug, position, ...timestamps })
    if (node.children) categoryRows(node.children, id, out)
  })
  return out
}

/** Bản sao thứ `variant` của một dòng sản phẩm; chỉ dùng khi SEED_SCALE=large. */
function variantOf(
  line: ProductLine & Partial<ExtraProductLine>,
  variant: number,
): ProductLine &
  Partial<ExtraProductLine> & { slug: string; stylePrefix: string; description: string } {
  const base = line.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  const gender = line.gender.toLowerCase()
  const description = describeProduct(line.name)
  if (variant === 0) {
    return { ...line, description, slug: `${base}-${gender}`, stylePrefix: line.code }
  }
  return {
    ...line,
    description,
    name: `${line.name} · Mẫu ${variant + 1}`,
    slug: `${base}-${gender}-mau-${variant + 1}`,
    stylePrefix: `${line.code}V${variant}`,
  }
}

/** Sinh toàn bộ dữ liệu danh mục. Hàm thuần: cùng `scale` luôn cho cùng kết quả. */
export function buildCatalog(scale: SeedScale): CatalogRows {
  const rng = createRng(20_261_222)
  const rows: CatalogRows = {
    categories: categoryRows(CATEGORY_TREE, null, []),
    sports: SPORTS.map((sport, position) => ({
      id: seedId(`sport:${sport.slug}`),
      name: sport.name,
      slug: sport.slug,
      position,
      ...timestamps,
    })),
    products: [],
    productSports: [],
    colorways: [],
    images: [],
    skus: [],
  }

  const maxColorways = scale === 'large' ? LARGE_COLORWAY_TARGET : Number.POSITIVE_INFINITY
  let colorwayIndex = 0
  for (const [productIndex, line] of productLines(scale).entries()) {
    addProduct(rows, line)
    for (const [position, palette] of palettesOf(line, productIndex).entries()) {
      if (colorwayIndex >= maxColorways) break
      addColorway(rows, { line, palette, position, index: colorwayIndex++ }, rng)
    }
  }
  return rows
}

type SeedLine = ReturnType<typeof variantOf>
type Palette = (typeof PALETTE)[number]

function palettesOf(line: SeedLine, productIndex: number): Palette[] {
  if (line.palettes === undefined) {
    // 0, 4, 8 bước trên bảng 12 màu: ba phối màu của một sản phẩm luôn khác nhau
    return Array.from(
      { length: COLORWAYS_PER_PRODUCT },
      (_, position) => PALETTE[(productIndex * 5 + position * 4) % PALETTE.length]!,
    )
  }
  return line.palettes.map((name) => {
    const palette = PALETTE.find((candidate) => candidate.name === name)
    if (palette === undefined) throw new Error(`${line.code}: không có phối màu "${name}"`)
    return palette
  })
}

/**
 * Các dòng sản phẩm sẽ tạo. Bản large chỉ lặp `PRODUCT_LINES`, để số đo tải (NFR-01) vẫn so được
 * với những lần đo trước.
 */
function productLines(scale: SeedScale): SeedLine[] {
  if (scale !== 'large')
    return [...PRODUCT_LINES, ...EXTRA_PRODUCT_LINES].map((line) => variantOf(line, 0))
  // Lặp giày (nhiều size) thêm bốn lần để vượt 25.000 SKU của NFR-01
  const shoes = PRODUCT_LINES.filter((line) => line.sizes === 'shoe')
  const templates = [...PRODUCT_LINES, ...shoes, ...shoes, ...shoes, ...shoes]
  const copies = new Map<string, number>()
  const count = Math.ceil(LARGE_COLORWAY_TARGET / COLORWAYS_PER_PRODUCT)
  return Array.from({ length: count }, (_, index) => {
    const template = templates[index % templates.length]!
    const copy = copies.get(template.code) ?? 0
    copies.set(template.code, copy + 1)
    return variantOf(template, copy)
  })
}

function addProduct(rows: CatalogRows, line: SeedLine): void {
  const productId = seedId(`product:${line.slug}`)
  rows.products.push({
    id: productId,
    category_id: seedId(`category:${line.category}`),
    name: line.name,
    slug: line.slug,
    description: line.description,
    gender: line.gender,
    attributes:
      line.sizes === 'shoe' || line.sizes === 'kids-shoe'
        ? { shoeHeight: line.shoeHeight ?? 'LOW' }
        : {},
    is_active: true,
    ...timestamps,
  })
  for (const sport of line.sports) {
    rows.productSports.push({ product_id: productId, sport_id: seedId(`sport:${sport}`) })
  }
}

interface SeedColorway {
  line: SeedLine
  palette: Palette
  /** Thứ tự trong sản phẩm. */
  position: number
  /** Thứ tự trong cả danh mục: quyết định hàng sale, hàng mới, hàng ngừng bán. */
  index: number
}

/** Thêm một phối màu cùng ảnh và size. Thứ tự gọi `rng` quyết định dữ liệu, nên không đổi chỗ. */
function addColorway(rows: CatalogRows, colorway: SeedColorway, rng: Rng): void {
  const { line, palette, position, index } = colorway
  const styleCode = `${line.stylePrefix}-${String(position + 1).padStart(3, '0')}`
  const colorwayId = seedId(`colorway:${styleCode}`)
  const onSale = index % 4 === 1
  const discount = [10, 20, 30, 40][randomInt(rng, 0, 3)]!
  const isNew = index % 5 === 0
  const daysAgo = isNew ? randomInt(rng, 0, 20) : randomInt(rng, 31, 400)

  rows.colorways.push({
    id: colorwayId,
    product_id: seedId(`product:${line.slug}`),
    style_code: styleCode,
    name: palette.name,
    colors: palette.colors,
    price: line.price,
    // Làm tròn xuống nghìn đồng; luôn nhỏ hơn giá gốc (BR-02)
    sale_price: onSale ? Math.floor((line.price * (100 - discount)) / 100 / 1000) * 1000 : null,
    released_at: new Date(SEED_ANCHOR.getTime() - daysAgo * DAY_MS).toISOString(),
    featured_rank: index < 12 ? index + 1 : null,
    // Một ít phối màu ngừng bán để thử BR-13
    is_active: index % 37 !== 36,
    position,
    ...timestamps,
  })
  rows.images.push({
    id: seedId(`image:${styleCode}:0`),
    colorway_id: colorwayId,
    // Ảnh nằm trong web (apps/web/public/catalog), tên theo mã phối màu
    url: `/catalog/${styleCode}.webp`,
    alt: `${line.name}, phối màu ${palette.name}`,
    position: 0,
    ...timestamps,
  })
  // Cứ 17 phối màu có 1 phối màu hết sạch hàng
  const soldOut = index % 17 === 16
  for (const size of sizesFor(line.sizes, line.gender)) {
    rows.skus.push({
      id: seedId(`sku:${styleCode}:${size}`),
      colorway_id: colorwayId,
      size,
      size_order: sizeOrder(size),
      stock: randomStock(rng, soldOut),
      version: 0,
      ...timestamps,
    })
  }
}

/** ~15% size hết hàng, ~15% sắp hết (1–3), còn lại 4–25. */
function randomStock(rng: Rng, soldOut: boolean): number {
  const roll = rng()
  if (soldOut || roll < 0.15) return 0
  return roll < 0.3 ? randomInt(rng, 1, 3) : randomInt(rng, 4, 25)
}

/**
 * Ghi dữ liệu danh mục vào database. Chạy lại bao nhiêu lần cũng cho cùng dữ liệu:
 * id suy ra từ khoá, và dòng đã có thì được ghi đè về giá trị seed.
 */
export async function seedCatalog(prisma: PrismaClient, scale: SeedScale): Promise<CatalogRows> {
  const rows = buildCatalog(scale)
  await prisma.$transaction(
    async (tx) => {
      // Thứ tự cha trước con, theo khoá ngoại
      await upsertRows(tx, TABLES.categories, rows.categories)
      await upsertRows(tx, TABLES.sports, rows.sports)
      await upsertRows(tx, TABLES.products, rows.products)
      await upsertRows(tx, TABLES.productSports, rows.productSports)
      await upsertRows(tx, TABLES.colorways, rows.colorways)
      await upsertRows(tx, TABLES.images, rows.images)
      await upsertRows(tx, TABLES.skus, rows.skus)
    },
    { timeout: 120_000 },
  )
  return rows
}
