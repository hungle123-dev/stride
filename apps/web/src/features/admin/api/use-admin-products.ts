import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createColorway,
  createProduct,
  createSku,
  fetchAdminProduct,
  fetchAdminProducts,
  updateColorway,
  updateProduct,
  updateSku,
  type AdminProduct,
  type ColorwayInput,
  type ProductInput,
} from './admin-products-api.ts'
import { refreshInventory } from './inventory-cache.ts'

/** Dưới ['me', …] nên bị xoá khi đăng xuất (use-session.ts). */
export const adminProductKeys = {
  all: ['me', 'admin', 'products'] as const,
  lists: () => [...adminProductKeys.all, 'list'] as const,
  list: (q: string, page: number) => [...adminProductKeys.lists(), q, page] as const,
  details: () => [...adminProductKeys.all, 'detail'] as const,
  detail: (id: string) => [...adminProductKeys.details(), id] as const,
}

export function useAdminProducts(q: string, page: number) {
  return useQuery({
    queryKey: adminProductKeys.list(q, page),
    queryFn: ({ signal }) => fetchAdminProducts({ q, page }, signal),
  })
}

/** `id` rỗng (form chưa chọn sản phẩm) thì không hỏi. */
export function useAdminProduct(id: string) {
  return useQuery({
    queryKey: adminProductKeys.detail(id),
    queryFn: id ? ({ signal }) => fetchAdminProduct(id, signal) : skipToken,
  })
}

/**
 * Mọi lần ghi trả chi tiết sản phẩm mới (05-api mục 4.6): đặt thẳng vào cache, rồi cho danh
 * sách tải lại vì tên, trạng thái hay số phối màu có thể đã đổi.
 */
function useProductSaved() {
  const queryClient = useQueryClient()
  return (product: AdminProduct) => {
    queryClient.setQueryData(adminProductKeys.detail(product.id), product)
    refreshInventory(queryClient)
    void queryClient.invalidateQueries({ queryKey: adminProductKeys.lists() })
  }
}

export function useProductMutations() {
  const onSuccess = useProductSaved()
  return {
    create: useMutation({ mutationFn: createProduct, onSuccess }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Partial<ProductInput> }) =>
        updateProduct(id, patch),
      onSuccess,
    }),
  }
}

/** Phối màu và size của một sản phẩm (WEB-15); cũng nhận lại chi tiết sản phẩm sau mỗi lần ghi. */
export function useColorwayMutations(productId: string) {
  const onSuccess = useProductSaved()
  return {
    create: useMutation({
      mutationFn: (input: ColorwayInput) => createColorway(productId, input),
      onSuccess,
    }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Partial<ColorwayInput> }) =>
        updateColorway(id, patch),
      onSuccess,
    }),
    updateSku: useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        updateSku(id, { isActive }),
      onSuccess,
    }),
    createSku: useMutation({
      mutationFn: ({ colorwayId, size }: { colorwayId: string; size: string }) =>
        createSku(colorwayId, { size, stock: 0 }),
      onSuccess,
    }),
  }
}
