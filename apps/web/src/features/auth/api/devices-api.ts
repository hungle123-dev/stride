import { apiRequest } from '@/lib/api-client.ts'

export interface Device {
  id: string
  userAgent: string | null
  ip: string | null
  lastUsedAt: string
  current: boolean
}

export async function fetchDevices(signal: AbortSignal): Promise<Device[]> {
  const { data } = await apiRequest<{ data: Device[] }>('/me/sessions', { signal })
  return data
}

/** Không có `id` thì đăng xuất mọi thiết bị khác (FR-AUTH-10). */
export function signOutDevices(id?: string): Promise<void> {
  return apiRequest<void>(id ? `/me/sessions/${id}` : '/me/sessions', { method: 'DELETE' })
}
