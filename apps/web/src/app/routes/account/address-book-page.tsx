import { useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { ConfirmDialog } from '@/components/overlays/confirm-dialog.tsx'
import {
  AddressCard,
  AddressForm,
  MAX_ADDRESSES,
  useAddresses,
  useAddressMutations,
  type Address,
} from '@/features/account/index.ts'

/** Đang sửa địa chỉ nào: 'new' là form thêm mới, null là không mở form. */
type Editing = string | 'new' | null

export function AddressBookPage() {
  const addresses = useAddresses()
  const [editing, setEditing] = useState<Editing>(null)

  const items = addresses.data ?? []
  const full = items.length >= MAX_ADDRESSES
  return (
    <section className="space-y-9">
      <title>Địa chỉ giao hàng | Stride</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-semibold">Địa chỉ giao hàng</h1>
        <Button
          disabled={(addresses.isError && !addresses.data) || full || editing === 'new'}
          aria-describedby={full ? 'address-limit' : undefined}
          onClick={() => setEditing('new')}
        >
          Thêm địa chỉ
        </Button>
      </div>
      {full && (
        <p id="address-limit" className="text-sm text-neutral-500">
          Sổ địa chỉ đã đủ {MAX_ADDRESSES} địa chỉ. Xoá bớt để thêm địa chỉ mới.
        </p>
      )}
      {addresses.error && <ErrorMessage what="sổ địa chỉ" error={addresses.error} />}
      {/* Tải lỗi mà chưa có dữ liệu thì không vẽ sổ: sổ rỗng ở đây là sai sự thật */}
      {(addresses.data || addresses.isPending) && (
        <AddressBookBody
          items={items}
          loading={addresses.isPending}
          editing={editing}
          setEditing={setEditing}
        />
      )}
    </section>
  )
}

interface BodyProps {
  items: Address[]
  loading: boolean
  editing: Editing
  setEditing: (editing: Editing) => void
}

function AddressBookBody({ items, loading, editing, setEditing }: BodyProps) {
  const { create, update, remove } = useAddressMutations()
  const [deleting, setDeleting] = useState<Address | null>(null)
  const close = () => setEditing(null)
  const busy = update.isPending || remove.isPending
  // Lỗi khi đang sửa thì form tự hiện; ở đây chỉ còn xoá và đặt mặc định
  const failed = remove.isError || (update.isError && editing === null)

  if (loading) return <LoadingMessage what="sổ địa chỉ" />
  return (
    <>
      <FormAlert message={failed ? 'Không làm được. Hãy thử lại.' : undefined} />
      {editing === 'new' && (
        <AddressForm
          allowDefault
          onSave={(input) => create.mutateAsync(input).then(close)}
          onCancel={close}
        />
      )}
      {items.length === 0 && editing !== 'new' && (
        <EmptyState icon="pin" title="Bạn chưa lưu địa chỉ nào" />
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((address) =>
          editing === address.id ? (
            <li key={address.id} className="md:col-span-2">
              <AddressForm
                initial={address}
                allowDefault={false}
                onSave={({ isDefault: _ignored, ...patch }) =>
                  update.mutateAsync({ id: address.id, patch }).then(close)
                }
                onCancel={close}
              />
            </li>
          ) : (
            <AddressCard
              key={address.id}
              address={address}
              busy={busy}
              onEdit={() => setEditing(address.id)}
              onMakeDefault={() => update.mutate({ id: address.id, patch: { isDefault: true } })}
              onDelete={() => setDeleting(address)}
            />
          ),
        )}
      </ul>
      {deleting && (
        <ConfirmDialog
          title="Xoá địa chỉ giao hàng?"
          description={`${deleting.recipientName} · ${deleting.street}, ${deleting.ward}, ${deleting.province}`}
          action="Xoá địa chỉ"
          destructive
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id)}
        />
      )}
    </>
  )
}
