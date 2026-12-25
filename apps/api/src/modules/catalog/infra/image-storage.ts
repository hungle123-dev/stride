import { AwsClient } from 'aws4fetch'

export interface ImageStorageSettings {
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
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
  const { accountId, bucket, accessKeyId, secretAccessKey } = settings
  const client = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' })
  const url = new URL(`https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key}`)
  url.searchParams.set('X-Amz-Expires', String(EXPIRES_SECONDS))
  const signed = await client.sign(url, {
    method: 'PUT',
    headers: { 'Content-Type': contentType, 'Content-Length': String(size) },
    aws: { signQuery: true, allHeaders: true },
  })
  return signed.url
}
