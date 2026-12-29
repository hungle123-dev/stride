export const CARRIER_CODES = ['GHN', 'GHTK', 'VIETTEL_POST', 'JT'] as const
export type CarrierCode = (typeof CARRIER_CODES)[number]

export interface Carrier {
  code: CarrierCode
  name: string
  /** Trang tra cứu của hãng. Không kèm mã trên URL: không hãng nào công bố tham số đó */
  trackingUrl: string
}

const CARRIERS: Record<CarrierCode, Omit<Carrier, 'code'>> = {
  GHN: { name: 'Giao Hàng Nhanh', trackingUrl: 'https://donhang.ghn.vn' },
  GHTK: { name: 'Giao Hàng Tiết Kiệm', trackingUrl: 'https://i.ghtk.vn' },
  VIETTEL_POST: {
    name: 'Viettel Post',
    trackingUrl: 'https://viettelpost.com.vn/tra-cuu-hanh-trinh-don/',
  },
  JT: { name: 'J&T Express', trackingUrl: 'https://jtexpress.vn/vi' },
}

export const carrierOf = (code: CarrierCode | null): Carrier | null =>
  code === null ? null : { code, ...CARRIERS[code] }
