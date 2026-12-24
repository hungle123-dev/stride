/**
 * Thứ tự khoá dòng SKU, dùng chung khi trừ kho và trả kho (04-database mục 5): mọi transaction
 * khoá cùng các SKU theo cùng thứ tự `id` tăng dần thì không thể chờ vòng nhau (deadlock).
 */
export function bySkuId(a: { skuId: string }, b: { skuId: string }): number {
  if (a.skuId === b.skuId) return 0
  return a.skuId < b.skuId ? -1 : 1
}
