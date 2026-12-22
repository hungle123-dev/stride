import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { fetchFacets, fetchProducts } from '../api/products.ts'

/** Giữ trang cũ trên màn hình trong lúc tải trang mới, để lưới không nhảy trắng khi đổi bộ lọc. */
export function useProducts(query: string) {
  return useQuery({
    queryKey: ['products', query],
    queryFn: ({ signal }) => fetchProducts(query, signal),
    placeholderData: keepPreviousData,
  })
}

export function useFacets(query: string) {
  return useQuery({
    queryKey: ['facets', query],
    queryFn: ({ signal }) => fetchFacets(query, signal),
    placeholderData: keepPreviousData,
  })
}
