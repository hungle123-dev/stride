import { createBucket, type BucketSettings } from '../../../shared/infra/r2.ts'

export interface ImageStorageSettings extends BucketSettings {
  /** Địa chỉ công khai của bucket, không có dấu / cuối */
  publicUrl: string
}

const EXPIRES_SECONDS = 300

/**
 * Link để trình duyệt PUT thẳng một file lên R2 (API kiểu S3), sống 5 phút. Loại và dung lượng
 * nằm trong chữ ký, nên link không dùng được cho file khác loại hay lớn hơn đã khai.
 */
export async function presignUpload(
  settings: ImageStorageSettings,
  { key, contentType, size }: { key: string; contentType: string; size: number },
): Promise<string> {
  const { client, baseUrl } = createBucket(settings)
  const url = new URL(`${baseUrl}/${key}`)
  url.searchParams.set('X-Amz-Expires', String(EXPIRES_SECONDS))
  const signed = await client.sign(url, {
    method: 'PUT',
    headers: { 'Content-Type': contentType, 'Content-Length': String(size) },
    aws: { signQuery: true, allHeaders: true },
  })
  return signed.url
}
