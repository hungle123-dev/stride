// API công khai của tính năng (ADR-0016): trang ở app/ và tính năng khác chỉ import qua file này.
export { AddressCard } from './components/address-card.tsx'
export { AddressChoice } from './components/address-choice.tsx'
export { AddressForm } from './components/address-form.tsx'
export { addressKeys, useAddresses, useAddressMutations } from './api/use-addresses.ts'
export { MAX_ADDRESSES, type Address } from './api/addresses-api.ts'
