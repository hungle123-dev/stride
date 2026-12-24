/** Bảng số liệu nhỏ, không khung (bảng size). Bảng quản trị có nút, lọc thì dùng `DataTable`. */
export function Table({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead>
        <tr>
          {headers.map((header) => (
            <th key={header} scope="col" className="border-b border-neutral-200 py-2 font-medium">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            {row.map((cell, index) => (
              <td key={index} className="border-b border-neutral-100 py-2">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
