// Bảng quy đổi tham khảo, dùng chung cho mọi sản phẩm cùng loại.
const SHOE_ROWS = [
  ['39', '6.5', '24.5'],
  ['40', '7', '25'],
  ['41', '8', '26'],
  ['42', '8.5', '26.5'],
  ['43', '9.5', '27.5'],
  ['44', '10', '28'],
  ['45', '11', '29'],
]
const APPAREL_ROWS = [
  ['XS', '82–86', '68–72'],
  ['S', '87–92', '73–78'],
  ['M', '93–100', '79–86'],
  ['L', '101–108', '87–94'],
  ['XL', '109–118', '95–104'],
  ['XXL', '119–130', '105–116'],
]

/** Bảng size (WEB-03): giày theo EU/US/cm, quần áo theo số đo. Mở bằng <details> nên dùng được bằng bàn phím. */
export function SizeGuide({ sizes }: { sizes: string[] }) {
  const isShoe = sizes.some((size) => /^\d/.test(size))
  if (!isShoe && !sizes.some((size) => APPAREL_ROWS.some(([s]) => s === size))) return null
  const [headers, rows] = isShoe
    ? [['EU', 'US', 'Chiều dài chân (cm)'], SHOE_ROWS]
    : [['Size', 'Vòng ngực (cm)', 'Vòng eo (cm)'], APPAREL_ROWS]
  return (
    <details className="text-sm">
      <summary className="cursor-pointer underline">Bảng size</summary>
      <table className="mt-2 w-full text-left">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className="border-b py-1 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, index) => (
                <td key={index} className="border-b border-neutral-100 py-1">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
