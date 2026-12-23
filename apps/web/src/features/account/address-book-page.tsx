import { useState } from 'react'
import { Button } from '../../shared/ui/button.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { AddressCard } from './address-card.tsx'
import { AddressForm } from './address-form.tsx'
import { MAX_ADDRESSES, type Address } from './addresses-api.ts'
import { useAddresses, useAddressMutations } from './use-addresses.ts'

/** Đang sửa địa chỉ nào: 'new' là form thêm mới, null là không mở form. */
type Editing = string | 'new' | null

export function AddressBookPage() {
  const addresses = useAddresses()
  const [editing, setEditing] = useState<Editing>(null)

  const items = addresses.data ?? []
  const full = items.length >= MAX_ADDRESSES
  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <title>Sổ địa chỉ | Stride</title>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Sổ địa chỉ</h1>
        <Button
          disabled={full || editing === 'new'}
          aria-describedby={full ? 'address-limit' : undefined}
          onClick={() => setEditing('new')}
        >
          Thêm địa chỉ
        </Button>
      </div>
      {full && (
        <p id="address-limit" className="text-sm text-neutral-600">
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
  const close = () => setEditing(null)
  const busy = update.isPending || remove.isPending

  if (loading) return <LoadingMessage what="sổ địa chỉ" />
  return (
    <>
      {editing === 'new' && (
        <AddressForm
          allowDefault
          onSave={(input) => create.mutateAsync(input).then(close)}
          onCancel={close}
        />
      )}
      {items.length === 0 && editing !== 'new' && <p>Bạn chưa lưu địa chỉ nào.</p>}
      <ul className="space-y-3">
        {items.map((address) =>
          editing === address.id ? (
            <li key={address.id}>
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
              onDelete={() => {
                if (window.confirm(`Xoá địa chỉ của ${address.recipientName}?`))
                  remove.mutate(address.id)
              }}
            />
          ),
        )}
      </ul>
    </>
  )
}
