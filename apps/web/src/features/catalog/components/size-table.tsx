import { Table } from '@/components/display/table.tsx'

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

/** Giày theo EU/US/cm, quần áo theo số đo. */
export function SizeTable({ kind }: { kind: 'shoe' | 'apparel' }) {
  const [headers, rows]: [string[], string[][]] =
    kind === 'shoe'
      ? [['EU', 'US', 'Chiều dài chân (cm)'], SHOE_ROWS]
      : [['Size', 'Vòng ngực (cm)', 'Vòng eo (cm)'], APPAREL_ROWS]
  return <Table headers={headers} rows={rows} />
}
