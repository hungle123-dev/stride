import type { Prisma } from '../../src/generated/prisma/client.ts'
import { prisma } from '../../src/utils/prisma.ts'

// Factory tạo dữ liệu test tối thiểu; không phụ thuộc seed (07-test-plan mục 3).
let sequence = 0
const next = () => ++sequence

export async function makeCategory(data: Partial<Prisma.CategoryUncheckedCreateInput> = {}) {
  const n = next()
  return prisma.category.create({ data: { name: `Danh mục ${n}`, slug: `danh-muc-${n}`, ...data } })
}

export async function makeProduct(data: Partial<Prisma.ProductUncheckedCreateInput> = {}) {
  const n = next()
  const categoryId = data.categoryId ?? (await makeCategory()).id
  return prisma.product.create({
    data: { name: `Sản phẩm ${n}`, slug: `san-pham-${n}`, gender: 'MEN', ...data, categoryId },
  })
}

export async function makeColorway(data: Partial<Prisma.ColorwayUncheckedCreateInput> = {}) {
  const n = next()
  const productId = data.productId ?? (await makeProduct()).id
  return prisma.colorway.create({
    data: {
      styleCode: `TST-${String(n).padStart(3, '0')}`,
      name: 'Đen/Trắng',
      colors: ['BLACK', 'WHITE'],
      price: 3_290_000,
      releasedAt: new Date('2026-12-01T00:00:00.000Z'),
      ...data,
      productId,
    },
  })
}

export async function makeSku(data: Partial<Prisma.SkuUncheckedCreateInput> = {}) {
  const colorwayId = data.colorwayId ?? (await makeColorway()).id
  return prisma.sku.create({
    data: { size: '42', sizeOrder: 420, stock: 5, ...data, colorwayId },
  })
}

export async function makeSport(data: Partial<Prisma.SportUncheckedCreateInput> = {}) {
  const n = next()
  return prisma.sport.create({ data: { name: `Môn ${n}`, slug: `mon-${n}`, ...data } })
}

export async function makeImage(data: Partial<Prisma.ProductImageUncheckedCreateInput> = {}) {
  const colorwayId = data.colorwayId ?? (await makeColorway()).id
  return prisma.productImage.create({
    data: { url: 'https://placehold.co/800x800/png', alt: 'Ảnh sản phẩm', ...data, colorwayId },
  })
}

export async function makeUser(data: Partial<Prisma.UserUncheckedCreateInput> = {}) {
  const n = next()
  return prisma.user.create({
    data: {
      email: `user-${n}@example.com`,
      // Chuỗi băm giả: factory không cần băm thật, test đăng nhập tự băm mật khẩu của nó
      passwordHash: 'not-a-real-hash',
      fullName: `Người dùng ${n}`,
      ...data,
    },
  })
}

export async function makeAddress(
  userId: string,
  data: Partial<Omit<Prisma.AddressUncheckedCreateInput, 'userId'>> = {},
) {
  const n = next()
  return prisma.address.create({
    data: {
      userId,
      recipientName: `Người nhận ${n}`,
      phone: '0901234567',
      province: 'TP. Hồ Chí Minh',
      district: 'Quận 1',
      ward: 'Phường Bến Nghé',
      street: `${n} Lê Lợi`,
      ...data,
    },
  })
}

/** Thêm một dòng vào giỏ của `userId`, tạo giỏ nếu chưa có. */
export async function makeCartItem(
  userId: string,
  skuId: string,
  data: Partial<Pick<Prisma.CartItemUncheckedCreateInput, 'quantity' | 'createdAt'>> = {},
) {
  const cart = await prisma.cart.upsert({ where: { userId }, create: { userId }, update: {} })
  return prisma.cartItem.create({ data: { cartId: cart.id, skuId, quantity: 1, ...data } })
}
