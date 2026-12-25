import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import { apiDownload } from '@/lib/api-client.ts'
import { readText } from '@/utils/form-data.ts'
import { formErrorsFrom } from '@/utils/form-errors.ts'

const REPORTS = { orders: 'don-hang', revenue: 'doanh-thu' } as const

type Report = keyof typeof REPORTS

async function download(report: Report, from: string, to: string) {
  const blob = await apiDownload(
    `/admin/exports/${report}.csv?${new URLSearchParams({ from, to })}`,
  )
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${REPORTS[report]}-${from}-${to}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}

/** Nút ở đầu trang Tổng quan, mở ngăn chọn khoảng ngày để tải số liệu cho kế toán (FR-ADM-16). */
export function ExportButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Icon name="external" className="mr-2 size-4" />
        Xuất CSV
      </Button>
      {open && <ExportSheet onClose={() => setOpen(false)} />}
    </>
  )
}

function ExportSheet({ onClose }: { onClose: () => void }) {
  const [notice, setNotice] = useState<Notice>(null)
  const [busy, setBusy] = useState(false)
  // Kế toán thường lấy tháng này: điền sẵn từ mùng 1 tới hôm nay, giờ Việt Nam
  const [today] = useState(() =>
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }),
  )

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement
    setNotice(null)
    setBusy(true)
    try {
      await download(button.value as Report, readText(data, 'from'), readText(data, 'to'))
    } catch (error) {
      const { fields, form } = formErrorsFrom(error)
      setNotice({
        tone: 'error',
        text: fields['to'] ?? fields['from'] ?? form ?? 'Không tải được.',
      })
    }
    setBusy(false)
  }

  return (
    <Sheet title="Xuất CSV" onClose={onClose}>
      <form onSubmit={submit} className="space-y-5 py-5">
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Từ ngày"
            type="date"
            name="from"
            defaultValue={`${today.slice(0, 8)}01`}
            required
          />
          <TextField label="Đến ngày" type="date" name="to" defaultValue={today} required />
        </div>
        <p className="text-sm text-neutral-500">Tối đa một năm. Mở được bằng Excel.</p>
        <NoticeText notice={notice} />
        <div className="grid gap-2">
          <Button type="submit" value="orders" disabled={busy}>
            Tải đơn hàng
          </Button>
          <Button type="submit" variant="secondary" value="revenue" disabled={busy}>
            Tải doanh thu
          </Button>
        </div>
      </form>
    </Sheet>
  )
}
