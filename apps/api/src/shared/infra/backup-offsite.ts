import { readFile } from 'node:fs/promises'
import { AwsClient } from 'aws4fetch'
import { newestBackup, type BackupFile } from './backup-age.ts'
import { logger } from './logger.ts'

export interface BackupStorageSettings {
  accountId: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
}

const TIMEOUT_MS = 60_000

/**
 * INF-30: giữ bản sao lưu mới nhất cũng có trên R2, để mất VPS không mất theo. Việc xoá bản cũ
 * do luật vòng đời của bucket lo.
 */
export function createOffsiteBackup(settings: BackupStorageSettings, dir: string) {
  const { accountId, bucket, accessKeyId, secretAccessKey } = settings
  // Ít lần thử lại: vòng lặp sau chạy lại, không giữ worker chờ lúc tắt
  const client = new AwsClient({
    accessKeyId,
    secretAccessKey,
    service: 's3',
    region: 'auto',
    retries: 2,
  })
  const base = `https://${accountId}.r2.cloudflarestorage.com/${bucket}`
  let confirmedAt: number | undefined

  async function send(url: string, init: RequestInit): Promise<Response> {
    return client.fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
  }

  /** Cùng tên nhưng khác cỡ là bản trong ngày đã được ghi đè, phải đẩy lại. */
  async function isStored(url: string, file: BackupFile): Promise<boolean> {
    const found = await send(url, { method: 'HEAD' })
    if (found.status === 404) return false
    if (!found.ok) throw new Error(`R2 HEAD ${file.name}: ${found.status}`)
    return Number(found.headers.get('content-length')) === file.size
  }

  return {
    async sync(): Promise<void> {
      const file = await newestBackup(dir)
      if (file === undefined) return
      const url = `${base}/${file.name}`
      if (!(await isStored(url, file))) {
        const stored = await send(url, { method: 'PUT', body: await readFile(file.path) })
        if (!stored.ok) throw new Error(`R2 PUT ${file.name}: ${stored.status}`)
        logger.info({ file: file.name, bytes: file.size }, 'backup copied offsite')
      }
      confirmedAt = file.modifiedAt
    },

    /** Tuổi của bản mới nhất chắc chắn đã ở R2. Chưa có bản nào thì vô hạn, để cảnh báo kêu. */
    ageSeconds(now: Date): number {
      return confirmedAt === undefined ? Infinity : (now.getTime() - confirmedAt) / 1000
    },
  }
}
