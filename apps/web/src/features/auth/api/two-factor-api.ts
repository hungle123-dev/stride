import { useQuery } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api-client.ts'

export interface TwoFactorStatus {
  enabled: boolean
  /** FR-AUTH-17: nhân viên phải bật trước khi vào trang quản trị */
  required: boolean
  recoveryCodesLeft: number
}

export interface TwoFactorSetup {
  secret: string
  otpauthUrl: string
}

// Dưới ['me', …] nên bị xoá khi đăng xuất
export const twoFactorKey = ['me', 'two-factor'] as const

export function useTwoFactor() {
  return useQuery({
    queryKey: twoFactorKey,
    queryFn: ({ signal }) => apiRequest<TwoFactorStatus>('/me/two-factor', { signal }),
  })
}

export function setupTwoFactor(currentPassword: string): Promise<TwoFactorSetup> {
  return apiRequest<TwoFactorSetup>('/me/two-factor', {
    method: 'POST',
    body: { currentPassword },
  })
}

export function confirmTwoFactor(code: string): Promise<{ recoveryCodes: string[] }> {
  return apiRequest('/me/two-factor/confirmation', { method: 'POST', body: { code } })
}

export function removeTwoFactor(input: { currentPassword: string; code: string }): Promise<void> {
  return apiRequest<void>('/me/two-factor/removal', { method: 'POST', body: input })
}
