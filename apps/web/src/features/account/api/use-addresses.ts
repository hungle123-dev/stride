import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createAddress,
  deleteAddress,
  fetchAddresses,
  updateAddress,
  type AddressFields,
} from './addresses-api.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const addressKeys = {
  all: ['me', 'addresses'] as const,
}

/** Chỉ dùng ở trang dưới RequireLogin, nên không cần chờ phiên. */
export function useAddresses() {
  return useQuery({
    queryKey: addressKeys.all,
    queryFn: ({ signal }) => fetchAddresses(signal),
  })
}

/** Ghi xong thì tải lại cả danh sách: đặt mặc định hay xoá đều đổi dòng khác (FR-AUTH-06). */
export function useAddressMutations() {
  const queryClient = useQueryClient()
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: addressKeys.all })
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
