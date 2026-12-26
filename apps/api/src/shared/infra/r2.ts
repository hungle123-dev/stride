import { AwsClient } from 'aws4fetch'

export interface BucketSettings {
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
}

/** Một bucket R2 (API kiểu S3): client đã ký và địa chỉ gốc của bucket. */
export function createBucket(settings: BucketSettings, options?: { retries: number }) {
  const { accountId, bucket, accessKeyId, secretAccessKey } = settings
  const keys = { accessKeyId, secretAccessKey, service: 's3', region: 'auto' }
  return {
    client: new AwsClient({ ...keys, ...options }),
    baseUrl: `https://${accountId}.r2.cloudflarestorage.com/${bucket}`,
  }
}
