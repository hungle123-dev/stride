import { useState } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { ConfirmDialog } from '@/components/ui/confirm-dialog.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import {
  AddressCard,
  AddressForm,
  MAX_ADDRESSES,
  useAddresses,
  useAddressMutations,
  type Address,
} from '@/features/account/index.ts'
import { toast } from '@/lib/toast.ts'
import { formatAddress } from '@/utils/format-address.ts'
import { messageFor } from '@/utils/message-for.ts'

/** Báo kết quả của một thao tác trên thẻ địa chỉ. */
const report = (done: string) => ({
  onSuccess: () => toast(done),
  onError: (error: unknown) =>
    toast(messageFor(error, {}, 'Chưa cập nhật được sổ địa chỉ. Hãy thử lại.'), { tone: 'error' }),
})

/** Đang sửa địa chỉ nào: 'new' là form thêm mới, null là không mở form. */
type Editing = string | 'new' | null

export function AddressBookPage() {
  const addresses = useAddresses()
  const [editing, setEditing] = useState<Editing>(null)

  const items = addresses.data ?? []
  const full = items.length >= MAX_ADDRESSES
  return (
    <section className="space-y-9">
      <title>Sổ địa chỉ | Stride</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display-caps text-5xl">Sổ địa chỉ</h1>
        <Button
          disabled={full || editing === 'new'}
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
      <AddressBookBody
        items={items}
        loading={addresses.isPending}
        editing={editing}
        setEditing={setEditing}
      />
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
  const saved = () => {
    close()
    toast('Đã lưu địa chỉ')
  }

  if (loading) return <LoadingMessage what="sổ địa chỉ" />
  return (
    <>
      {editing === 'new' && (
        <AddressForm
          allowDefault
          onSave={(input) => create.mutateAsync(input).then(saved)}
          onCancel={close}
        />
      )}
      {items.length === 0 && editing !== 'new' && (
        <p className="rounded-xl bg-neutral-100 px-6 py-15 text-center">
          Bạn chưa lưu địa chỉ nào.
        </p>
      )}
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((address) =>
          editing === address.id ? (
            <li key={address.id} className="md:col-span-2">
              <AddressForm
                initial={address}
                allowDefault={false}
                onSave={({ isDefault: _ignored, ...patch }) =>
                  update.mutateAsync({ id: address.id, patch }).then(saved)
                }
                onCancel={close}
              />
            </li>
          ) : (
            <AddressCard
              key={address.id}
              address={address}
              busy={update.isPending || remove.isPending}
              onEdit={() => setEditing(address.id)}
              onMakeDefault={() =>
                update.mutate(
                  { id: address.id, patch: { isDefault: true } },
                  report('Đã đổi địa chỉ mặc định'),
                )
              }
              onDelete={() => setDeleting(address)}
            />
          ),
        )}
      </ul>
      {deleting && (
        <DeleteAddress address={deleting} remove={remove} onClose={() => setDeleting(null)} />
      )}
    </>
  )
}

interface DeleteAddressProps {
  address: Address
  remove: ReturnType<typeof useAddressMutations>['remove']
  onClose: () => void
}

function DeleteAddress({ address, remove, onClose }: DeleteAddressProps) {
  return (
    <ConfirmDialog
      title={`Xoá địa chỉ của ${address.recipientName}?`}
      text={`${formatAddress(address)}. Đơn đã đặt tới địa chỉ này không bị ảnh hưởng.`}
      confirmLabel="Xoá địa chỉ"
      onConfirm={() => remove.mutate(address.id, report('Đã xoá địa chỉ'))}
      onClose={onClose}
    />
  )
}
