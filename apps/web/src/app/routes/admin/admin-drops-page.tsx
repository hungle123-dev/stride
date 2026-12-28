import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { DropSheet, DropTable, useAdminDrops } from '@/features/admin/index.ts'

/** `/admin/mo-ban` (FR-DROP-01): lịch mở bán giới hạn. */
export function AdminDropsPage() {
  const drops = useAdminDrops()
  const [adding, setAdding] = useState(false)
  return (
    <section className="space-y-6">
      <title>Mở bán | Quản trị Stride</title>
      <PageHeading title="Mở bán" subtitle="Số lượng mở bán là tồn kho của phối màu.">
        <Button onClick={() => setAdding(true)}>
          <Icon name="plus" className="mr-2 size-4" />
          Tạo đợt
        </Button>
      </PageHeading>
      {drops.isPending ? (
        <LoadingMessage />
      ) : drops.isLoadingError ? (
        <ErrorMessage what="đợt mở bán" error={drops.error} />
      ) : drops.data.data.length === 0 ? (
        <EmptyState icon="clock" title="Chưa có đợt nào" />
      ) : (
        <DropTable drops={drops.data.data} />
      )}
      {adding && <DropSheet onClose={() => setAdding(false)} />}
    </section>
  )
}
