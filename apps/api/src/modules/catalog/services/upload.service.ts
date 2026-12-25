import { randomUUID } from 'node:crypto'
import { IMAGE_STORAGE } from '../../../config.ts'
import { AppError } from '../../../shared/infra/app-error.ts'
import type { ImageUploadInput } from '../http/upload.schema.ts'
import { presignUpload } from '../infra/image-storage.ts'

/** Chưa khai biến R2 thì tắt: web ẩn nút, ô dán URL vẫn dùng được. */
export const isUploadEnabled = (): boolean => IMAGE_STORAGE !== null

const EXTENSIONS = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' } as const

/** FR-ADM-17. Tên file ngẫu nhiên: không ghi đè ảnh cũ mà đơn đã chụp, không đoán được. */
export async function createImageUpload({
  contentType,
  size,
}: ImageUploadInput): Promise<{ uploadUrl: string; publicUrl: string }> {
  if (IMAGE_STORAGE === null) {
    throw new AppError('UPLOAD_UNAVAILABLE', { detail: 'Máy chủ chưa cấu hình nơi lưu ảnh.' })
  }
  const key = `products/${randomUUID()}.${EXTENSIONS[contentType]}`
  const uploadUrl = await presignUpload(IMAGE_STORAGE, { key, contentType, size })
  return { uploadUrl, publicUrl: `${IMAGE_STORAGE.publicUrl}/${key}` }
}
