/** Số sao của một đánh giá: "★★★★☆", đọc là "4 trên 5 sao". */
export function Stars({ value }: { value: number }) {
  return (
    <span>
      <span aria-hidden="true">{'★'.repeat(value) + '☆'.repeat(5 - value)}</span>
      <span className="sr-only">{value} trên 5 sao</span>
    </span>
  )
}
