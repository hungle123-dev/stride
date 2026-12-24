/** Giá trị chữ của một ô trong form, đã bỏ khoảng trắng hai đầu; ô không có thì là chuỗi rỗng. */
export function readText(data: FormData, name: string): string {
  const value = data.get(name)
  return typeof value === 'string' ? value.trim() : ''
}
