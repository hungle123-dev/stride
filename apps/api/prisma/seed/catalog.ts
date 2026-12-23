import type { PrismaClient } from '../../src/generated/prisma/client.ts'
import { sizeOrder } from '../../src/models/size.ts'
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
import { upsertRows, type Row, type TableSpec } from './upsert.ts'

export type SeedScale = 'default' | 'large'

/**
 * Mốc thời gian cố định của seed. Nhãn "Mới" (≤ 30 ngày, FR-CAT-09) tính từ mốc này,
 * nên sau một tháng sẽ không còn hàng "Mới": dời mốc nếu cần, test không dựa vào seed.
 */
export const SEED_ANCHOR = new Date('2026-12-22T00:00:00.000Z')
const DAY_MS = 86_400_000
const COLORWAYS_PER_PRODUCT = 3
const IMAGES_PER_COLORWAY = 3
const LARGE_COLORWAY_TARGET = 2000

const GENDER_LABEL = { MEN: 'nam', WOMEN: 'nữ', KIDS: 'trẻ em', UNISEX: 'mọi giới tính' } as const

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

function categoryRows(
  nodes: readonly CategoryNode[],
  parentId: string | null,
  out: Row[],
  names: Map<string, string>,
): Row[] {
  nodes.forEach((node, position) => {
    const id = seedId(`category:${node.slug}`)
    names.set(node.slug, node.name)
    out.push({ id, parent_id: parentId, name: node.name, slug: node.slug, position, ...timestamps })
    if (node.children) categoryRows(node.children, id, out, names)
  })
  return out
}

/** Bản sao thứ `variant` của một dòng sản phẩm; chỉ dùng khi SEED_SCALE=large. */
function variantOf(
  line: ProductLine,
  variant: number,
): ProductLine & { slug: string; stylePrefix: string } {
  const base = line.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  const gender = line.gender.toLowerCase()
  if (variant === 0) return { ...line, slug: `${base}-${gender}`, stylePrefix: line.code }
  return {
    ...line,
    name: `${line.name} · Mẫu ${variant + 1}`,
    slug: `${base}-${gender}-mau-${variant + 1}`,
    stylePrefix: `${line.code}V${variant}`,
  }
}

/** Sinh toàn bộ dữ liệu danh mục. Hàm thuần: cùng `scale` luôn cho cùng kết quả. */
export function buildCatalog(scale: SeedScale): CatalogRows {
  const rng = createRng(20_261_222)
  const categoryNames = new Map<string, string>()
  const rows: CatalogRows = {
    categories: categoryRows(CATEGORY_TREE, null, [], categoryNames),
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

  // Bản large lặp giày (nhiều size) thêm bốn lần để có đủ 25.000 SKU của NFR-01
  const shoes = PRODUCT_LINES.filter((line) => line.sizes === 'shoe')
  const templates =
    scale === 'large' ? [...PRODUCT_LINES, ...shoes, ...shoes, ...shoes, ...shoes] : PRODUCT_LINES
  const productCount =
    scale === 'large'
      ? Math.ceil(LARGE_COLORWAY_TARGET / COLORWAYS_PER_PRODUCT)
      : PRODUCT_LINES.length
  const copies = new Map<string, number>()
  let colorwayIndex = 0

  for (let p = 0; p < productCount; p++) {
    const template = templates[p % templates.length]!
    const copy = copies.get(template.code) ?? 0
    copies.set(template.code, copy + 1)
    const line = variantOf(template, copy)
    const productId = seedId(`product:${line.slug}`)
    rows.products.push({
      id: productId,
      category_id: seedId(`category:${line.category}`),
      name: line.name,
      slug: line.slug,
      description: `${line.name}: ${categoryNames.get(line.category)?.toLowerCase()} cho ${GENDER_LABEL[line.gender]}.`,
      gender: line.gender,
      attributes: line.sizes === 'shoe' || line.sizes === 'kids-shoe' ? { shoeHeight: 'LOW' } : {},
      is_active: true,
      ...timestamps,
    })
    for (const sport of line.sports) {
      rows.productSports.push({ product_id: productId, sport_id: seedId(`sport:${sport}`) })
    }

    for (let k = 0; k < COLORWAYS_PER_PRODUCT; k++) {
      if (scale === 'large' && colorwayIndex >= LARGE_COLORWAY_TARGET) break
      const c = colorwayIndex++
      // 0, 4, 8 bước trên bảng 12 màu: ba phối màu của một sản phẩm luôn khác nhau
      const palette = PALETTE[(p * 5 + k * 4) % PALETTE.length]!
      const styleCode = `${line.stylePrefix}-${String(k + 1).padStart(3, '0')}`
      const colorwayId = seedId(`colorway:${styleCode}`)
      const onSale = c % 4 === 1
      const discount = [10, 20, 30, 40][randomInt(rng, 0, 3)]!
      const isNew = c % 5 === 0
      const daysAgo = isNew ? randomInt(rng, 0, 20) : randomInt(rng, 31, 400)

      rows.colorways.push({
        id: colorwayId,
        product_id: productId,
        style_code: styleCode,
        name: palette.name,
        colors: palette.colors,
        price: line.price,
        // Làm tròn xuống nghìn đồng; luôn nhỏ hơn giá gốc (BR-02)
        sale_price: onSale ? Math.floor((line.price * (100 - discount)) / 100 / 1000) * 1000 : null,
        released_at: new Date(SEED_ANCHOR.getTime() - daysAgo * DAY_MS).toISOString(),
        featured_rank: c < 12 ? c + 1 : null,
        // Một ít phối màu ngừng bán để thử BR-13
        is_active: c % 37 !== 36,
        position: k,
        ...timestamps,
      })

      for (let i = 0; i < IMAGES_PER_COLORWAY; i++) {
        rows.images.push({
          id: seedId(`image:${styleCode}:${i}`),
          colorway_id: colorwayId,
          url: `https://placehold.co/800x800/png?text=${encodeURIComponent(`${styleCode} ${i + 1}`)}`,
          alt: `${line.name}, phối màu ${palette.name}, ảnh ${i + 1}/${IMAGES_PER_COLORWAY}`,
          position: i,
          ...timestamps,
        })
      }

      // Cứ 17 phối màu có 1 phối màu hết sạch hàng; còn lại ~15% size hết, ~15% sắp hết (1–3)
      const soldOut = c % 17 === 16
      for (const size of sizesFor(line.sizes, line.gender)) {
        const roll = rng()
        const stock =
          soldOut || roll < 0.15 ? 0 : roll < 0.3 ? randomInt(rng, 1, 3) : randomInt(rng, 4, 25)
        rows.skus.push({
          id: seedId(`sku:${styleCode}:${size}`),
          colorway_id: colorwayId,
          size,
          size_order: sizeOrder(size),
          stock,
          version: 0,
          ...timestamps,
        })
      }
    }
  }

  return rows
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
