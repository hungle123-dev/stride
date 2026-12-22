import {
  clearDefaultAddress,
  countAddresses,
  deleteAddressById,
  findAddresses,
  findNewestAddressId,
  findOwnedAddress,
  insertAddress,
  updateAddressById,
  type AddressRow,
} from '../repositories/address.repository.ts'
import { runInTransaction, type Db } from '../repositories/transaction.repository.ts'
import { lockUser } from '../repositories/user.repository.ts'
import { AppError } from '../utils/app-error.ts'
import type { CreateAddressInput, UpdateAddressInput } from '../validators/address.schema.ts'

/** FR-AUTH-06 */
export const MAX_ADDRESSES = 10

export type Address = AddressRow

export function listAddresses(userId: string): Promise<Address[]> {
  return findAddresses(userId)
}

/**
 * Mọi thao tác ghi khoá dòng user trước (lockUser), nên các request của cùng một người chạy
 * lần lượt: không vượt 10 địa chỉ, không có hai địa chỉ mặc định.
 */
function withUserLock<T>(userId: string, work: (tx: Db) => Promise<T>): Promise<T> {
  return runInTransaction(async (tx) => {
    await lockUser(userId, tx)
    return work(tx)
  })
}

/** Địa chỉ đầu tiên luôn là mặc định, để khách có địa chỉ giao hàng ngay khi đặt đơn. */
export function createAddress(userId: string, input: CreateAddressInput): Promise<Address> {
  return withUserLock(userId, async (tx) => {
    const count = await countAddresses(userId, tx)
    if (count >= MAX_ADDRESSES) {
      throw new AppError('ADDRESS_LIMIT_REACHED', 422, {
        detail: `Sổ địa chỉ đã đủ ${MAX_ADDRESSES} địa chỉ; hãy xoá bớt trước khi thêm`,
      })
    }
    const { isDefault: wantsDefault, ...fields } = input
    const isDefault = count === 0 || wantsDefault === true
    if (isDefault) await clearDefaultAddress(userId, tx)
    return insertAddress({ ...fields, userId, isDefault }, tx)
  })
}

async function findOrNotFound(userId: string, id: string, tx: Db): Promise<Address> {
  const address = await findOwnedAddress(userId, id, tx)
  // Địa chỉ của người khác cũng trả 404, để không đoán được mã nào tồn tại
  if (address === null) throw new AppError('NOT_FOUND', 404, { detail: 'Không tìm thấy địa chỉ' })
  return address
}

export function updateAddress(
  userId: string,
  id: string,
  input: UpdateAddressInput,
): Promise<Address> {
  return withUserLock(userId, async (tx) => {
    const current = await findOrNotFound(userId, id, tx)
    if (input.isDefault === true && !current.isDefault) await clearDefaultAddress(userId, tx)
    return updateAddressById(id, input, tx)
  })
}

/** Xoá địa chỉ mặc định thì địa chỉ mới nhất còn lại lên làm mặc định. */
export function deleteAddress(userId: string, id: string): Promise<void> {
  return withUserLock(userId, async (tx) => {
    const current = await findOrNotFound(userId, id, tx)
    await deleteAddressById(id, tx)
    if (!current.isDefault) return
    const nextId = await findNewestAddressId(userId, tx)
    if (nextId !== null) await updateAddressById(nextId, { isDefault: true }, tx)
  })
}
