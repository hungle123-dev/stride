import { useSyncExternalStore } from 'react'

/** Nút trong toast: `to` là sang trang khác, `onClick` là làm ngay (hoàn tác). */
export type ToastAction = { label: string } & ({ to: string } | { onClick: () => void })

export interface ToastProduct {
  name: string
  variant: string
  price: number
  imageUrl: string | undefined
}

export interface ToastOptions {
  tone?: 'success' | 'error'
  /** Sản phẩm câu báo nói tới, để khách kiểm lại đúng màu, đúng size. */
  product?: ToastProduct
  actions?: readonly ToastAction[]
  /** Thao tác vừa rồi bấm bằng bàn phím: đưa focus tới nút đầu tiên, vì toast nằm xa chỗ đang đứng. */
  focus?: boolean
}

export interface ToastItem extends ToastOptions {
  id: number
  text: string
}

const listeners = new Set<() => void>()
let current: ToastItem | null = null
let lastId = 0

/**
 * Báo kết quả một thao tác ở góc màn hình, gọi được từ bất cứ đâu. Mỗi lúc chỉ một câu, câu mới
 * thay câu cũ: xếp chồng thì che mất nội dung ở màn hẹp, mà thao tác mới nhất mới là thứ khách cần
 * biết. Lỗi của một ô nhập thì vẫn hiện cạnh ô đó, không dùng toast.
 */
export function toast(text: string, options: ToastOptions = {}): void {
  lastId += 1
  update({ id: lastId, text, ...options })
}

/** `id`: toast hết giờ không được gỡ nhầm toast vừa thay nó. */
export function dismissToast(id: number): void {
  if (current?.id === id) update(null)
}

export function clearToast(): void {
  update(null)
}

export function useToast(): ToastItem | null {
  return useSyncExternalStore(subscribe, () => current)
}

function update(next: ToastItem | null): void {
  current = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
