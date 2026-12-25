import { useState, type FormEvent } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Card } from '@/components/display/card.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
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

/** Tải số liệu cho kế toán (FR-ADM-16). */
export function ExportPanel() {
  const [notice, setNotice] = useState<Notice>(null)
  const [busy, setBusy] = useState(false)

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
    <Card aria-label="Xuất CSV" className="space-y-3">
      <h2 className="font-semibold">Xuất CSV</h2>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Từ ngày" type="date" name="from" required />
          <TextField label="Đến ngày" type="date" name="to" required />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary" size="sm" value="orders" disabled={busy}>
            Đơn hàng
          </Button>
          <Button type="submit" variant="secondary" size="sm" value="revenue" disabled={busy}>
            Doanh thu
          </Button>
        </div>
      </form>
      <NoticeText notice={notice} />
    </Card>
  )
}
