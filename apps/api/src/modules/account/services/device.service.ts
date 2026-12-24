import { findActiveSessions, revokeUserTokens } from '../repositories/refresh-token.repository.ts'

export interface DeviceSession {
  id: string
  userAgent: string | null
  ip: string | null
  lastUsedAt: Date
  current: boolean
}

/** FR-AUTH-10: các thiết bị đang đăng nhập, mới dùng trước. */
export async function listDevices(
  userId: string,
  currentId: string | undefined,
  now: Date,
): Promise<DeviceSession[]> {
  const sessions = await findActiveSessions(userId, now)
  return sessions.map(({ familyId, createdAt, userAgent, ip }) => ({
    id: familyId,
    userAgent,
    ip,
    lastUsedAt: createdAt,
    current: familyId === currentId,
  }))
}

export async function signOutDevice(userId: string, familyId: string, now: Date): Promise<void> {
  await revokeUserTokens({ userId, familyId }, now)
}

export async function signOutOtherDevices(
  userId: string,
  currentId: string,
  now: Date,
): Promise<void> {
  await revokeUserTokens({ userId, familyId: { not: currentId } }, now)
}
