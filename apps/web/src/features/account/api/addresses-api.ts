import { apiRequest } from '@/lib/api-client.ts'

export interface Address {
  id: string
  recipientName: string
  phone: string
  province: string
  district: string
  ward: string
  street: string
  isDefault: boolean
}

/** Không gửi `district`: cấp quận, huyện đã bỏ, API tự để trống. */
export type AddressFields = Omit<Address, 'id' | 'isDefault' | 'district'>

/** FR-AUTH-06; server cũng chặn, giao diện chỉ dùng để nói trước cho khách. */
export const MAX_ADDRESSES = 10

export async function fetchAddresses(signal?: AbortSignal): Promise<Address[]> {
  return (await apiRequest<{ data: Address[] }>('/me/addresses', { signal })).data
}

export function createAddress(input: AddressFields & { isDefault?: boolean }): Promise<Address> {
  return apiRequest<Address>('/me/addresses', { method: 'POST', body: input })
}

export function updateAddress(
  id: string,
  patch: Partial<AddressFields> & { isDefault?: true },
): Promise<Address> {
  return apiRequest<Address>(`/me/addresses/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: patch,
  })
}

export function deleteAddress(id: string): Promise<void> {
  return apiRequest<void>(`/me/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
