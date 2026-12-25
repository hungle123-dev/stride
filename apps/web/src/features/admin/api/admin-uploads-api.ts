import { apiRequest } from '@/lib/api-client.ts'

export const UPLOAD_TYPES = 'image/webp,image/jpeg,image/png'

export function fetchUploadStatus(signal?: AbortSignal): Promise<{ enabled: boolean }> {
  return apiRequest('/admin/uploads', { signal })
}

/** FR-ADM-17: xin link ký sẵn rồi gửi file thẳng tới nơi lưu; trả địa chỉ công khai của ảnh. */
export async function uploadImage(file: File): Promise<string> {
  const { uploadUrl, publicUrl } = await apiRequest<{ uploadUrl: string; publicUrl: string }>(
    '/admin/uploads',
    { method: 'POST', body: { contentType: file.type, size: file.size } },
  )
  const stored = await fetch(uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type },
  })
  if (!stored.ok) throw new Error(`Upload failed: ${stored.status}`)
  return publicUrl
}
