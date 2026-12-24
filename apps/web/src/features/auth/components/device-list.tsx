import { Button } from '@/components/actions/button.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { formatDateTime } from '@/utils/format-date.ts'
import { useDevices, useSignOutDevices } from '../api/use-devices.ts'
import { deviceLabel } from '../utils/device-label.ts'

export function DeviceList() {
  const devices = useDevices()
  const signOut = useSignOutDevices()
  if (devices.isError) return <p>Không tải được danh sách thiết bị.</p>
  if (!devices.data) return null
  return (
    <div className="space-y-3 text-sm">
      <FormAlert message={signOut.isError ? 'Không đăng xuất được. Hãy thử lại.' : undefined} />
      <ul aria-label="Thiết bị" className="divide-y divide-neutral-200">
        {devices.data.map((device) => (
          <li key={device.id} className="flex items-center justify-between gap-4 py-2">
            <span>
              <span className="font-medium">{deviceLabel(device.userAgent)}</span>
              <span className="block text-neutral-600">
                {[device.ip, `dùng lúc ${formatDateTime(device.lastUsedAt)}`]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            {device.current ? (
              <span>Thiết bị này</span>
            ) : (
              <Button
                variant="link"
                disabled={signOut.isPending}
                onClick={() => signOut.mutate(device.id)}
              >
                Đăng xuất
              </Button>
            )}
          </li>
        ))}
      </ul>
      {devices.data.length > 1 && (
        <Button
          variant="secondary"
          disabled={signOut.isPending}
          onClick={() => signOut.mutate(undefined)}
        >
          Đăng xuất mọi thiết bị khác
        </Button>
      )}
    </div>
  )
}
