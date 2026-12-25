import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiQuery } from '@/features/catalog/index.ts'
import script from '../../public/early-product.js?raw'

describe('early-product.js', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    delete window.strideEarly
    window.history.replaceState(null, '', '/')
  })

  it('PERF-07: trang danh sách gọi sẵn đúng URL mà JS chính sẽ gọi', () => {
    const search = '?page=2&utm=x&sort=newest&gender=MEN&gender=WOMEN&q=&color=den'
    window.history.replaceState(null, '', `/san-pham${search}`)
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    )
    new Function(script)()
    expect(window.strideEarly?.path).toBe(
      `/api/v1/products?group=product&${apiQuery(new URLSearchParams(search))}`,
    )
  })
})
