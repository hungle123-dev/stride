import { apiRequest } from '@/lib/api-client.ts'

export interface TwoFactorStatus {
  enabled: boolean
  recoveryCodesLeft: number
}

export interface TwoFactorSetup {
  secret: string
  otpauthUrl: string
}

export function fetchTwoFactor(signal?: AbortSignal): Promise<TwoFactorStatus> {
  return apiRequest<TwoFactorStatus>('/me/two-factor', { signal })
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
