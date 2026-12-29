import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { config } from '../../../config.ts'
import { AppError } from '../../../shared/infra/app-error.ts'

// Khoá bí mật TOTP phải đọc lại được nên không băm; mã hoá để bản sao database không đủ sinh mã
const ALGORITHM = 'aes-256-gcm'
const IV_BYTES = 12
const TAG_BYTES = 16

function key(): Buffer {
  if (config.TOTP_ENCRYPTION_KEY === undefined) {
    throw new AppError('SERVICE_UNAVAILABLE', { detail: 'Máy chủ chưa đặt khoá xác thực hai lớp.' })
  }
  return Buffer.from(config.TOTP_ENCRYPTION_KEY, 'base64')
}

/** `iv | tag | bản mã`, base64. */
export function sealSecret(secret: Uint8Array): string {
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv(ALGORITHM, key(), iv)
  const data = Buffer.concat([cipher.update(secret), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64')
}

export function openSecret(sealed: string): Buffer {
  const bytes = Buffer.from(sealed, 'base64')
  const decipher = createDecipheriv(ALGORITHM, key(), bytes.subarray(0, IV_BYTES))
  decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES))
  return Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()])
}
