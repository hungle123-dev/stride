/** Một dòng địa chỉ. Địa chỉ mới không còn quận, huyện; địa chỉ và đơn cũ vẫn có. */
export function formatAddress(address: {
  street: string
  ward: string
  district: string
  province: string
}): string {
  return [address.street, address.ward, address.district, address.province]
    .filter(Boolean)
    .join(', ')
}
