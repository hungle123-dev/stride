/** Phần địa chỉ của một địa chỉ giao hàng, viết trên một dòng: "12 Lê Lợi, Bến Nghé, Quận 1, TP. HCM". */
export function formatAddress(address: {
  street: string
  ward: string
  district: string
  province: string
}): string {
  return [address.street, address.ward, address.district, address.province].join(', ')
}
