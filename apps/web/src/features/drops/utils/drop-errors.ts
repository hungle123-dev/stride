import { messageFor } from '@/utils/message-for.ts'

const MESSAGES = {
  DROP_NOT_OPEN: 'Đợt chưa mở hoặc đã đóng.',
  DROP_LIMIT: 'Bạn đã mua ở đợt này rồi. Xem đơn trong mục Đơn hàng.',
  OUT_OF_STOCK: 'Size này vừa hết. Chọn size khác hoặc chờ suất chưa trả tiền mở lại.',
  PRICE_CHANGED: 'Giá hoặc phí giao vừa đổi. Hãy xem lại rồi bấm mua.',
  ITEM_UNAVAILABLE: 'Sản phẩm này đã ngừng bán.',
  NOT_FOUND: 'Đợt này không còn nữa. Hãy tải lại trang.',
  TOO_MANY_REQUESTS: 'Bạn bấm quá nhanh. Đợi một phút rồi thử lại.',
  SERVICE_UNAVAILABLE: 'Đang quá đông. Hãy bấm lại sau vài giây.',
}

export const dropErrorMessage = (error: unknown) =>
  messageFor(error, MESSAGES, 'Chưa gửi được. Hãy kiểm tra mạng rồi bấm lại.')
