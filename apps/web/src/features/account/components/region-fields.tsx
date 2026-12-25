import { useState } from 'react'
import { Select } from '@/components/forms/select.tsx'
import { useRegions } from '@/features/account/api/use-regions.ts'

interface RegionFieldsProps {
  initial: { province: string; ward: string; district: string } | undefined
  errors: Partial<Record<string, string>>
}

/** Chọn tỉnh, thành rồi phường, xã; đổi tỉnh thì chọn lại phường. */
export function RegionFields({ initial, errors }: RegionFieldsProps) {
  const regions = useRegions()
  const [chosen, setChosen] = useState(initial?.province ?? '')
  const province = regions.data?.find((item) => item.name === chosen)
  const failed = regions.isError ? 'Không tải được danh sách. Hãy tải lại trang.' : undefined
  // Địa chỉ ghi theo địa giới cũ không còn trong danh sách: nói rõ để khách chọn lại
  const outdated =
    // Chọn tỉnh khác rồi thì câu nhắc hết việc
    initial && chosen === initial.province && regions.data && !hasWard(regions.data, initial)
      ? `Đang lưu: ${[initial.ward, initial.district, initial.province].filter(Boolean).join(', ')}. Chọn lại theo địa giới mới.`
      : undefined

  return (
    <>
      <Select
        // Danh sách tải xong thì dựng lại, để giá trị ban đầu khớp được
        key={regions.data ? 'loaded' : 'loading'}
        label="Tỉnh, thành phố"
        name="province"
        autoComplete="address-level1"
        value={province?.name ?? ''}
        onChange={(event) => setChosen(event.currentTarget.value)}
        disabled={!regions.data}
        hint={outdated}
        error={errors['province'] ?? failed}
      >
        <option value="">Chọn tỉnh, thành phố</option>
        {regions.data?.map((item) => (
          <option key={item.name}>{item.name}</option>
        ))}
      </Select>
      <Select
        key={province?.name ?? ''}
        label="Phường, xã"
        name="ward"
        autoComplete="address-level2"
        defaultValue={province?.wards.includes(initial?.ward ?? '') ? initial?.ward : ''}
        disabled={!province}
        error={errors['ward']}
      >
        <option value="">Chọn phường, xã</option>
        {province?.wards.map((ward) => (
          <option key={ward}>{ward}</option>
        ))}
      </Select>
    </>
  )
}

function hasWard(
  regions: { name: string; wards: string[] }[],
  { province, ward }: { province: string; ward: string },
): boolean {
  return regions.some((item) => item.name === province && item.wards.includes(ward))
}
