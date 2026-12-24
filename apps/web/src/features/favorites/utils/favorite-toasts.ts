import { toast } from '@/lib/toast.ts'
import { messageFor } from '@/utils/message-for.ts'

const ERRORS = {
  FAVORITES_FULL: 'Danh sách yêu thích đã đủ 100 sản phẩm. Hãy bỏ bớt trước khi thêm.',
  NOT_FOUND: 'Sản phẩm này không còn bán.',
}

export function toastSaved(): void {
  toast('Đã lưu vào Yêu thích', {
    actions: [{ label: 'Xem danh sách', to: '/tai-khoan/yeu-thich' }],
  })
}

export function toastRemoved(undo: () => void): void {
  toast('Đã bỏ khỏi Yêu thích', { actions: [{ label: 'Hoàn tác', onClick: undo }] })
}

export function toastFavoriteError(error: unknown): void {
  toast(messageFor(error, ERRORS, 'Chưa lưu được. Hãy thử lại.'), { tone: 'error' })
}
