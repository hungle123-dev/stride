import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createProduct,
  fetchAdminProduct,
  fetchAdminProducts,
  updateProduct,
  type AdminProduct,
  type ProductInput,
} from './admin-products-api.ts'

// Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts)
export const ADMIN_PRODUCTS_KEY = ['me', 'admin', 'products'] as const
const productKey = (id: string) => [...ADMIN_PRODUCTS_KEY, 'detail', id] as const

export function useAdminProducts(q: string, page: number) {
  return useQuery({
    queryKey: [...ADMIN_PRODUCTS_KEY, 'list', q, page],
    queryFn: ({ signal }) => fetchAdminProducts({ q, page }, signal),
    placeholderData: keepPreviousData,
  })
}

export function useAdminProduct(id: string) {
  return useQuery({
    queryKey: productKey(id),
    queryFn: ({ signal }) => fetchAdminProduct(id, signal),
  })
}

/**
 * Mọi lần ghi trả chi tiết sản phẩm mới (05-api mục 4.6): đặt thẳng vào cache, rồi cho danh
 * sách tải lại vì tên, trạng thái hay số phối màu có thể đã đổi.
 */
export function useSaveProduct() {
  const queryClient = useQueryClient()
  const onSuccess = (product: AdminProduct) => {
    queryClient.setQueryData(productKey(product.id), product)
    void queryClient.invalidateQueries({ queryKey: [...ADMIN_PRODUCTS_KEY, 'list'] })
  }
  return {
    create: useMutation({ mutationFn: createProduct, onSuccess }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Partial<ProductInput> }) =>
        updateProduct(id, patch),
      onSuccess,
    }),
  }
}
