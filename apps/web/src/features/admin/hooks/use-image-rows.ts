import { useState } from 'react'

export interface ImageRow {
  url: string
  alt: string
}

/**
 * Danh sách ảnh của phối màu: thứ tự trên màn hình là thứ tự gửi lên (05-api mục 4.6). Giá trị
 * nằm trong state chứ không trong ô nhập, vì đổi thứ tự phải giữ nguyên nội dung từng dòng.
 */
export function useImageRows(initial: ImageRow[]) {
  const [rows, setRows] = useState(initial.length > 0 ? initial : [{ url: '', alt: '' }])
  const update = (index: number, patch: Partial<ImageRow>) =>
    setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  const move = (index: number, by: -1 | 1) => {
    const next = [...rows]
    const [row] = next.splice(index, 1)
    if (row) next.splice(index + by, 0, row)
    setRows(next)
  }
  const remove = (index: number) => setRows(rows.filter((_, i) => i !== index))
  const add = () => setRows([...rows, { url: '', alt: '' }])
  // Ảnh vừa tải lên vào dòng còn trống URL đầu tiên, không có thì thêm dòng. Dùng dạng hàm vì
  // tải xong có thể sau khi người dùng đã sửa danh sách
  const addUrl = (url: string) =>
    setRows((current) => {
      const empty = current.findIndex((row) => row.url.trim() === '')
      if (empty === -1) return [...current, { url, alt: '' }]
      return current.map((row, i) => (i === empty ? { ...row, url } : row))
    })
  // Dòng bỏ trống cả hai ô thì không gửi
  const filled = rows.filter((row) => row.url.trim() !== '' || row.alt.trim() !== '')
  return { rows, update, move, remove, add, addUrl, filled }
}
