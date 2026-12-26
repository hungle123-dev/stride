import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import type { CreateAddressInput, UpdateAddressInput } from '../http/address.schema.ts'
import {
  countOwnedAddresses,
  deleteAddressById,
  findNewestAddressId,
  findOwnedAddress,
  findOwnedAddresses,
  insertAddress,
  revokeDefaultAddress,
  updateAddressById,
  type AddressRow,
} from '../repositories/address.repository.ts'

// Module đơn hàng đọc địa chỉ nhận trong transaction đặt hàng
export { findOwnedAddress, type AddressRow } from '../repositories/address.repository.ts'

/** FR-AUTH-06 */
export const MAX_ADDRESSES = 10

export type Address = AddressRow

export function listAddresses(userId: string): Promise<Address[]> {
  return findOwnedAddresses(userId)
}

/** Địa chỉ đầu tiên luôn là mặc định, để khách có địa chỉ giao hàng ngay khi đặt đơn. */
export function createAddress(userId: string, input: CreateAddressInput): Promise<Address> {
  return withUserLock(userId, async (tx) => {
    const count = await countOwnedAddresses(userId, tx)
    if (count >= MAX_ADDRESSES) {
      throw new AppError('ADDRESS_LIMIT_REACHED', {
        detail: `Sổ địa chỉ đã đủ ${MAX_ADDRESSES} địa chỉ. Hãy xoá bớt trước khi thêm.`,
      })
    }
    const { isDefault: wantsDefault, ...fields } = input
    const isDefault = count === 0 || wantsDefault === true
    if (isDefault) await revokeDefaultAddress(userId, tx)
    return insertAddress({ ...fields, userId, isDefault }, tx)
  })
}

async function findOrNotFound(userId: string, id: string, tx: Db): Promise<Address> {
  const address = await findOwnedAddress(userId, id, tx)
  // Địa chỉ của người khác cũng trả 404, để không đoán được mã nào tồn tại
  if (address === null) throw notFound('địa chỉ')
  return address
}

export function updateAddress({
  userId,
  id,
  input,
}: {
  userId: string
  id: string
  input: UpdateAddressInput
}): Promise<Address> {
  return withUserLock(userId, async (tx) => {
    const current = await findOrNotFound(userId, id, tx)
    if (input.isDefault === true && !current.isDefault) await revokeDefaultAddress(userId, tx)
    return updateAddressById(id, input, tx)
  })
}

/** Xoá địa chỉ mặc định thì địa chỉ mới nhất còn lại lên làm mặc định. */
export function deleteAddress(userId: string, id: string): Promise<void> {
  return withUserLock(userId, async (tx) => {
    const current = await findOwnedAddress(userId, id, tx)
    // DELETE luôn thành công: không có (hay không phải của mình) thì không xoá gì
    if (current === null) return
    await deleteAddressById(id, tx)
    if (!current.isDefault) return
    const nextId = await findNewestAddressId(userId, tx)
    if (nextId !== null) await updateAddressById(nextId, { isDefault: true }, tx)
  })
}
