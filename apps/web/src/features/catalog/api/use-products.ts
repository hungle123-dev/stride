import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchFacets, fetchProduct, fetchProducts } from './products-api.ts'

export const productKeys = {
  all: ['products'] as const,
  list: (query: string) => [...productKeys.all, 'list', query] as const,
  facets: (query: string) => [...productKeys.all, 'facets', query] as const,
  detail: (slug: string) => [...productKeys.all, 'detail', slug] as const,
}

/** Giữ trang cũ trên màn hình trong lúc tải trang mới, để lưới không nhảy trắng khi đổi bộ lọc. */
export function useProducts(query: string) {
  return useQuery({
    queryKey: productKeys.list(query),
    queryFn: ({ signal }) => fetchProducts(query, signal),
    placeholderData: keepPreviousData,
  })
}

export function useFacets(query: string) {
  return useQuery({
    queryKey: productKeys.facets(query),
    queryFn: ({ signal }) => fetchFacets(query, signal),
    placeholderData: keepPreviousData,
  })
}

/** Một lần tải gồm mọi phối màu, nên đổi phối màu không cần gọi lại API. */
export function useProduct(slug: string) {
  return useQuery({
    queryKey: productKeys.detail(slug),
    queryFn: ({ signal }) => fetchProduct(slug, signal),
  })
}
