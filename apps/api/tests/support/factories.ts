import type { Prisma } from '../../src/generated/prisma/client.ts'
import { ORDER_CODE_ALPHABET } from '../../src/modules/order/models/order-code.ts'
import { prisma } from '../../src/shared/infra/prisma.ts'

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

/** Gắn sản phẩm với môn (bảng nối `product_sports`); thiếu bên nào thì tạo bên đó. */
export async function linkSport(data: Partial<Prisma.ProductSportUncheckedCreateInput> = {}) {
  const productId = data.productId ?? (await makeProduct()).id
  const sportId = data.sportId ?? (await makeSport()).id
  return prisma.productSport.create({ data: { productId, sportId } })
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

export async function makeAddress(data: Partial<Prisma.AddressUncheckedCreateInput> = {}) {
  const n = next()
  const userId = data.userId ?? (await makeUser()).id
  return prisma.address.create({
    data: {
      recipientName: `Người nhận ${n}`,
      phone: '0901234567',
      province: 'TP. Hồ Chí Minh',
      district: 'Quận 1',
      ward: 'Phường Bến Nghé',
      street: `${n} Lê Lợi`,
      ...data,
      userId,
    },
  })
}

type CartItemOverrides = Partial<
  Pick<Prisma.CartItemUncheckedCreateInput, 'quantity' | 'createdAt'>
> & {
  userId?: string
  skuId?: string
}

/** Thêm một dòng vào giỏ của `userId`, tạo giỏ nếu chưa có. Giỏ đi theo người dùng nên nhận `userId` thay cho `cartId`. */
export async function makeCartItem({ userId, skuId, ...data }: CartItemOverrides = {}) {
  const owner = userId ?? (await makeUser()).id
  const sku = skuId ?? (await makeSku()).id
  const cart = await prisma.cart.upsert({
    where: { userId: owner },
    create: { userId: owner },
    update: {},
  })
  return prisma.cartItem.create({ data: { quantity: 1, ...data, cartId: cart.id, skuId: sku } })
}

/** Mã đơn đúng định dạng và khác nhau cho mỗi `n`: viết `n` theo cơ số 32 bằng bảng ký tự mã đơn. */
function testOrderCode(n: number): string {
  let rest = n
  let random = ''
  for (let i = 0; i < 6; i += 1) {
    random = ORDER_CODE_ALPHABET.charAt(rest % 32) + random
    rest = Math.floor(rest / 32)
  }
  return `STR-261222-${random}`
}

/** Đơn tối thiểu hợp lệ (một dòng, PENDING, có lịch sử đầu tiên). */
/** Đơn một dòng; `skuId` chọn SKU của dòng đó (đánh giá cần đơn chứa đúng sản phẩm, BR-19). */
export async function makeOrder(
  data: Partial<Prisma.OrderUncheckedCreateInput> = {},
  item: { skuId?: string } = {},
) {
  const n = next()
  const userId = data.userId ?? (await makeUser()).id
  const skuId = item.skuId ?? (await makeSku()).id
  // Như đặt đơn thật: đơn chưa xuất kho thì đang giữ hàng (BR-31)
  if (['PENDING', 'CONFIRMED'].includes(data.status ?? 'PENDING')) {
    await prisma.sku.update({ where: { id: skuId }, data: { reserved: { increment: 1 } } })
  }
  return prisma.order.create({
    data: {
      code: testOrderCode(n),
      subtotal: 3_290_000,
      shippingFee: 0,
      total: 3_290_000,
      shipRecipientName: 'Nguyễn An',
      shipPhone: '0901234567',
      shipProvince: 'Hà Nội',
      shipDistrict: 'Quận Ba Đình',
      shipWard: 'Phường Kim Mã',
      shipStreet: '12 Kim Mã',
      idempotencyKey: `key-${n}`,
      requestHash: 'hash',
      ...data,
      userId,
      items: {
        create: {
          skuId,
          productName: 'Sản phẩm',
          colorwayName: 'Đen',
          styleCode: 'TST-001',
          size: '42',
          unitPrice: 3_290_000,
          quantity: 1,
          lineTotal: 3_290_000,
        },
      },
      history: { create: { toStatus: 'PENDING', changedByUserId: userId } },
    },
  })
}

/** Sự kiện chưa chuyển trong outbox, như đơn vừa đặt để lại; thiếu `orderId` thì tạo đơn. */
export async function makeOutboxEvent(data: Partial<Prisma.OutboxEventUncheckedCreateInput> = {}) {
  const orderId = data.orderId ?? (await makeOrder()).id
  return prisma.outboxEvent.create({
    data: { type: 'ORDER_PLACED', payload: {}, ...data, orderId },
  })
}

/** Giao dịch của một đơn ONLINE; thiếu `orderId` thì tạo đơn, số tiền mặc định là `total`. */
export async function makePayment(data: Partial<Prisma.PaymentUncheckedCreateInput> = {}) {
  const order =
    data.orderId === undefined
      ? await makeOrder({ paymentMethod: 'ONLINE' })
      : await prisma.order.findUniqueOrThrow({ where: { id: data.orderId } })
  return prisma.payment.create({ data: { amount: order.total, ...data, orderId: order.id } })
}

/** Một dòng yêu thích; thiếu bên nào thì tạo bên đó. `createdAt` truyền vào để xếp thứ tự. */
export async function makeFavorite(data: Partial<Prisma.FavoriteUncheckedCreateInput> = {}) {
  const userId = data.userId ?? (await makeUser()).id
  const productId = data.productId ?? (await makeProduct()).id
  return prisma.favorite.create({ data: { ...data, userId, productId } })
}

/** Mã đang bật, giảm 10%, còn hạn một năm và còn nhiều lượt; đổi qua `data`. */
export async function makePromoCode(data: Partial<Prisma.PromoCodeUncheckedCreateInput> = {}) {
  return prisma.promoCode.create({
    data: {
      code: `TEST${next()}`,
      percent: 10,
      maxUses: 100,
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      ...data,
    },
  })
}
