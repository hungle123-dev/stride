/** "Đang tải…" hoặc "Đang tải đơn hàng…", cùng một câu ở mọi trang. */
export function LoadingMessage({ what }: { what?: string }) {
  return (
    <p className="text-neutral-500">{what === undefined ? 'Đang tải…' : `Đang tải ${what}…`}</p>
  )
}
