import { useQuery } from '@tanstack/react-query'
import { fetchProduct } from '../api/products.ts'

/** Một lần tải gồm mọi phối màu, nên đổi phối màu không cần gọi lại API. */
export function useProduct(slug: string) {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: ({ signal }) => fetchProduct(slug, signal),
  })
}
