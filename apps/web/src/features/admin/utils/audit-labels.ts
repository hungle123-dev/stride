import type { AuditLog } from '@/features/admin/api/admin-audit-api.ts'
import { ROLE_LABELS } from '@/features/admin/utils/role-labels.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { COLOR_LABELS, GENDER_LABELS } from '@/utils/labels.ts'

export const AUDIT_TARGETS = [
  { value: 'product', label: 'Sản phẩm' },
  { value: 'colorway', label: 'Phối màu' },
  { value: 'sku', label: 'Size và tồn kho' },
  { value: 'promo', label: 'Mã giảm giá' },
  { value: 'drop', label: 'Đợt mở bán' },
  { value: 'order', label: 'Tiền của đơn' },
  { value: 'return', label: 'Trả hàng' },
  { value: 'review', label: 'Đánh giá' },
  { value: 'user', label: 'Tài khoản' },
  { value: 'category', label: 'Danh mục' },
  { value: 'sport', label: 'Môn thể thao' },
  { value: 'report', label: 'Xuất dữ liệu' },
]

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  'product.create': 'Tạo sản phẩm',
  'product.update': 'Sửa sản phẩm',
  'colorway.create': 'Thêm phối màu',
  'colorway.update': 'Sửa phối màu',
  'sku.create': 'Thêm size',
  'sku.stock': 'Đặt tồn kho',
  'sku.update': 'Ẩn hoặc hiện size',
  'drop.create': 'Tạo đợt mở bán',
  'drop.update': 'Sửa đợt mở bán',
  'drop.delete': 'Xoá đợt mở bán',
  'promo.create': 'Tạo mã giảm giá',
  'promo.update': 'Sửa mã giảm giá',
  'order.refund': 'Ghi nhận hoàn tiền',
  'order.payment_review': 'Kiểm giao dịch bị nghi',
  'order.tracking': 'Sửa mã vận đơn',
  'return.transition': 'Xử lý trả hàng',
  'order.write_off': 'Huỷ đơn, không nhập lại kho',
  'review.visibility': 'Ẩn hoặc hiện đánh giá',
  'user.role': 'Đổi vai trò',
  'user.lock': 'Khoá hoặc mở tài khoản',
  'user.two_factor': 'Bật hoặc tắt xác thực hai lớp',
  'category.create': 'Thêm danh mục',
  'category.update': 'Sửa danh mục',
  'sport.create': 'Thêm môn',
  'sport.update': 'Sửa môn',
  'report.export': 'Xuất file CSV',
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Tên',
  slug: 'Slug',
  description: 'Mô tả',
  gender: 'Giới tính',
  category: 'Danh mục',
  sports: 'Môn',
  isActive: 'Đang hiện',
  styleCode: 'Mã phối màu',
  colors: 'Nhóm màu',
  price: 'Giá',
  salePrice: 'Giá sale',
  releasedAt: 'Ngày ra mắt',
  images: 'Ảnh',
  size: 'Size',
  stock: 'Tồn',
  code: 'Mã',
  percent: 'Phần trăm',
  maxUses: 'Số lượt',
  perUserLimit: 'Lượt mỗi khách',
  expiresAt: 'Hạn dùng',
  isHidden: 'Đã ẩn',
  isLocked: 'Đã khoá',
  parentId: 'Mục cha',
  position: 'Thứ tự',
  role: 'Vai trò',
  status: 'Trạng thái',
  note: 'Ghi chú',
  amount: 'Số tiền',
  refundAmount: 'Tiền hoàn',
  paymentId: 'Giao dịch',
  opensAt: 'Mở bán lúc',
  endsAt: 'Đóng lúc',
  trackingCode: 'Mã vận đơn',
  outcome: 'Kết quả',
  transactionNo: 'Mã giao dịch VNPay',
}

/** Trường lưu mã trong database: hiện cho người đọc bằng chữ. */
const VALUE_LABELS: Record<string, Record<string, string>> = {
  role: ROLE_LABELS,
  gender: GENDER_LABELS,
  colors: COLOR_LABELS,
  outcome: { SUCCEEDED: 'VNPay đã thu', FAILED: 'Không thu' },
  status: {
    REQUESTED: 'Chờ duyệt',
    APPROVED: 'Đã chấp nhận',
    REJECTED: 'Từ chối',
    RECEIVED: 'Đã nhận hàng',
    REFUNDED: 'Đã hoàn tiền',
  },
}

const ISO_TIME = /^\d{4}-\d\d-\d\dT/
const HIDDEN_FIELDS = new Set(['parentId', 'paymentId', 'slug', 'colorwayId'])

const MONEY_FIELDS = new Set(['price', 'salePrice', 'amount', 'refundAmount'])

const isBlank = (value: unknown) =>
  value === null || value === '' || (Array.isArray(value) && value.length === 0)

function formatValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'trống'
  if (typeof value === 'boolean') return value ? 'có' : 'không'
  if (typeof value === 'number' && MONEY_FIELDS.has(field)) return formatVnd(value)
  if (field === 'images' && Array.isArray(value)) return `${value.length} ảnh`
  if (Array.isArray(value)) {
    return value.map((item) => formatValue(field, item)).join(', ') || 'trống'
  }
  if (typeof value === 'string' && ISO_TIME.test(value)) return formatDateTime(value)
  return VALUE_LABELS[field]?.[String(value)] ?? String(value)
}

/** Mỗi trường một dòng: "Giá: 500.000₫ → 600.000₫"; lúc tạo thì chỉ có giá trị mới. */
/** Nhật ký lưu slug; không còn mục đó thì giữ slug. */
function withNames(names: Record<string, string>) {
  return (field: string, value: unknown): unknown => {
    if (field === 'category' && typeof value === 'string') return names[value] ?? value
    if (field !== 'sports' || !Array.isArray(value)) return value
    return value.map((slug) => names[String(slug)] ?? slug)
  }
}

const describeField = (field: string, change: string) =>
  `${FIELD_LABELS[field] ?? field}: ${change}`

export function describeChange(
  { before, after }: Pick<AuditLog, 'before' | 'after'>,
  /** Slug danh mục, môn sang tên. */
  names: Record<string, string> = {},
): string[] {
  const named = withNames(names)
  // Lúc xoá chỉ còn giá trị cũ
  if (after === null) {
    return Object.entries(before ?? {})
      .filter(([field, value]) => !HIDDEN_FIELDS.has(field) && !isBlank(value))
      .map(([field, value]) => describeField(field, formatValue(field, named(field, value))))
  }
  // Form gửi mọi trường: chỉ kể trường thật sự đổi. Id nội bộ không giúp người đọc.
  const changed = Object.entries(after).filter(
    ([field, value]) =>
      !HIDDEN_FIELDS.has(field) &&
      // Lúc tạo mới, ô để trống không phải một thay đổi
      !((before === null || !(field in before)) && isBlank(value)) &&
      !(
        before &&
        JSON.stringify((before as Record<string, unknown>)[field]) === JSON.stringify(value)
      ),
  )
  return changed.map(([field, value]) => {
    const next = formatValue(field, named(field, value))
    const change =
      before && field in before
        ? `${formatValue(field, named(field, before[field]))} → ${next}`
        : next
    return describeField(field, change)
  })
}
