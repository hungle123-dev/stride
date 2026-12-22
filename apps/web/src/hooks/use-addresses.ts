import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createAddress,
  deleteAddress,
  fetchAddresses,
  updateAddress,
  type AddressFields,
} from '../api/addresses.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const ADDRESSES_KEY = ['me', 'addresses'] as const

export function useAddresses(enabled: boolean) {
  return useQuery({
    queryKey: ADDRESSES_KEY,
    queryFn: ({ signal }) => fetchAddresses(signal),
    enabled,
  })
}

/** Ghi xong thì tải lại cả danh sách: đặt mặc định hay xoá đều đổi dòng khác (FR-AUTH-06). */
export function useAddressMutations() {
  const queryClient = useQueryClient()
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: ADDRESSES_KEY })
  return {
    create: useMutation({ mutationFn: createAddress, onSuccess }),
    update: useMutation({
      mutationFn: ({
        id,
        patch,
      }: {
        id: string
        patch: Partial<AddressFields> & { isDefault?: true }
      }) => updateAddress(id, patch),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: deleteAddress, onSuccess }),
  }
}
