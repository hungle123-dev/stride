import { randomBytes } from 'node:crypto'
import { AppError, fieldError, notFound } from '../../../shared/infra/app-error.ts'
import { hashToken } from '../../../shared/infra/tokens.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { clearAttempts, guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { recordAudit } from '../../audit/index.ts'
import { verifyPassword } from '../infra/password.ts'
import { openSecret, sealSecret } from '../infra/totp-cipher.ts'
import { base32, matchingStep, otpauthUrl } from '../models/totp.ts'
import {
  consumeRecoveryCode,
  consumeTotpStep,
  countRecoveryCodes,
  deleteRecoveryCodes,
  findTwoFactor,
  insertRecoveryCodes,
  updateTotp,
  type TwoFactorRow,
} from '../repositories/two-factor.repository.ts'

const SECRET_BYTES = 20
const RECOVERY_CODES = 8

async function twoFactorOf(userId: string, db?: Db): Promise<TwoFactorRow> {
  const user = await findTwoFactor(userId, db)
  if (user === null) throw notFound('tài khoản')
  return user
}

/** 10 ký tự base32 (50 bit), chia đôi cho dễ chép. Lưu bản băm như mọi token. */
function newRecoveryCode(): string {
  const text = base32(randomBytes(7)).slice(0, 10)
  return `${text.slice(0, 5)}-${text.slice(5)}`
}
const hashRecoveryCode = (code: string) => hashToken(code.replaceAll('-', '').toUpperCase())

/** Mã 6 số của app xác thực, hoặc một mã dự phòng. Đúng thì mã đó không dùng lại được. */
async function redeemCode(
  userId: string,
  sealed: string,
  code: string,
  now: Date,
): Promise<boolean> {
  if (!/^\d{6}$/.test(code)) return consumeRecoveryCode(userId, hashRecoveryCode(code), now)
  const step = matchingStep(openSecret(sealed), code, now)
  return step !== null && (await consumeTotpStep(userId, step))
}

const wrongCode = () => new AppError('TWO_FACTOR_INVALID', { detail: 'Mã xác thực không đúng.' })

/** FR-AUTH-16: bước thứ hai của đăng nhập. Tài khoản chưa bật thì không hỏi gì. */
export async function assertSecondFactor(
  userId: string,
  code: string | undefined,
  now: Date,
): Promise<void> {
  const { totpSecret, totpEnabledAt } = await twoFactorOf(userId)
  if (totpEnabledAt === null || totpSecret === null) return
  if (code === undefined) {
    throw new AppError('TWO_FACTOR_REQUIRED', { detail: 'Nhập mã từ ứng dụng xác thực.' })
  }
  if (!(await redeemCode(userId, totpSecret, code, now))) throw wrongCode()
}

export async function getTwoFactorStatus(userId: string) {
  const { totpEnabledAt } = await twoFactorOf(userId)
  const enabled = totpEnabledAt !== null
  return { enabled, recoveryCodesLeft: enabled ? await countRecoveryCodes(userId) : 0 }
}

async function assertPassword(user: TwoFactorRow, password: string): Promise<void> {
  if (await verifyPassword(user.passwordHash, password)) return
  throw fieldError('currentPassword', 'Mật khẩu hiện tại không đúng')
}

/** Sinh khoá mới, chưa bật: phải nhập đúng một mã (`confirm`) để chắc app đã lưu khoá. */
export async function setupTwoFactor(userId: string, password: string, now: Date) {
  await guardAttempt(`two-factor:${userId}`, now)
  const user = await twoFactorOf(userId)
  await assertPassword(user, password)
  if (user.totpEnabledAt !== null) {
    throw new AppError('INVALID_TRANSITION', { detail: 'Xác thực hai lớp đang bật.' })
  }
  const secret = randomBytes(SECRET_BYTES)
  await updateTotp(userId, { totpSecret: sealSecret(secret) })
  const text = base32(secret)
  return { secret: text, otpauthUrl: otpauthUrl(user.email, text) }
}

/** Bật, trả mã dự phòng đúng một lần. */
export async function confirmTwoFactor(userId: string, code: string, now: Date) {
  await guardAttempt(`two-factor:${userId}`, now)
  const recoveryCodes = Array.from({ length: RECOVERY_CODES }, newRecoveryCode)
  await withUserLock(userId, async (tx) => {
    const user = await twoFactorOf(userId, tx)
    if (user.totpEnabledAt !== null || user.totpSecret === null) {
      throw new AppError('INVALID_TRANSITION', { detail: 'Hãy bắt đầu cài đặt lại.' })
    }
    const step = matchingStep(openSecret(user.totpSecret), code, now)
    if (step === null) throw fieldError('code', 'Mã không đúng. Kiểm tra giờ trên điện thoại.')
    await updateTotp(userId, { totpEnabledAt: now, totpLastStep: step }, tx)
    await deleteRecoveryCodes(userId, tx)
    await insertRecoveryCodes(userId, recoveryCodes.map(hashRecoveryCode), tx)
    const log = { actorId: userId, targetId: userId, targetLabel: user.email }
    await recordAudit({ ...log, action: 'user.two_factor', after: { enabled: true } }, tx)
  })
  await clearAttempts(`two-factor:${userId}`)
  return { recoveryCodes }
}

/** Tắt cần cả mật khẩu lẫn mã, nên ai chỉ cầm máy đang đăng nhập thì không tắt được. */
export async function removeTwoFactor(
  userId: string,
  { currentPassword, code }: { currentPassword: string; code: string },
  now: Date,
): Promise<void> {
  await guardAttempt(`two-factor:${userId}`, now)
  const user = await twoFactorOf(userId)
  await assertPassword(user, currentPassword)
  if (user.totpEnabledAt === null || user.totpSecret === null) return
  if (!(await redeemCode(userId, user.totpSecret, code, now)))
    throw fieldError('code', 'Mã không đúng')
  await withUserLock(userId, async (tx) => {
    await updateTotp(userId, { totpSecret: null, totpEnabledAt: null, totpLastStep: null }, tx)
    await deleteRecoveryCodes(userId, tx)
    const log = { actorId: userId, targetId: userId, targetLabel: user.email }
    await recordAudit({ ...log, action: 'user.two_factor', after: { enabled: false } }, tx)
  })
  await clearAttempts(`two-factor:${userId}`)
}
