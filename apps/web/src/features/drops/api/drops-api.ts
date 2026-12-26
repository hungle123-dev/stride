import type { ShippingMethod } from '@/features/cart/index.ts'
import { apiRequest } from '@/lib/api-client.ts'

/** 05-api: đợt sắp mở và đang mở (FR-DROP-04). */
export interface Drop {
  id: string
  opensAt: string
  endsAt: string
  product: { name: string; slug: string }
  colorway: {
    name: string
    styleCode: string
    price: number
    salePrice: number | null
    image: { url: string; alt: string } | null
  }
  sizes: { skuId: string; size: string; available: boolean }[]
}

export interface DropList {
  /** Giờ server lúc trả lời, để đếm ngược */
  now: string
  shippingOptions: { method: ShippingMethod; fee: number; minDays: number; maxDays: number }[]
  data: Drop[]
}

export function fetchDrops(signal?: AbortSignal): Promise<DropList> {
  return apiRequest('/drops', { signal })
}
