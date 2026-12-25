import { useMutation, useQuery } from '@tanstack/react-query'
import { FileButton } from '@/components/forms/file-button.tsx'
import {
  fetchUploadStatus,
  UPLOAD_TYPES,
  uploadImage,
} from '@/features/admin/api/admin-uploads-api.ts'
import { ApiError } from '@/lib/api-client.ts'

/** Nút tải ảnh lên; máy chủ chưa cấu hình nơi lưu thì không hiện. */
export function ImageUpload({
  onUploaded,
  onBusy,
}: {
  onUploaded: (url: string) => void
  onBusy: (busy: boolean) => void
}) {
  const status = useQuery({
    queryKey: ['me', 'admin', 'uploads'] as const,
    queryFn: ({ signal }) => fetchUploadStatus(signal),
    staleTime: Infinity,
  })
  const upload = useMutation({
    mutationFn: uploadImage,
    onMutate: () => onBusy(true),
    onSuccess: onUploaded,
    onSettled: () => onBusy(false),
  })
  if (!status.data?.enabled) return null

  const invalid = upload.error instanceof ApiError ? upload.error.errors[0]?.message : undefined
  return (
    <>
      <FileButton
        label={upload.isPending ? 'Đang tải…' : 'Tải ảnh lên'}
        accept={UPLOAD_TYPES}
        disabled={upload.isPending}
        onPick={(file) => upload.mutate(file)}
      />
      {upload.isError && (
        <p role="alert" className="w-full text-sm text-danger">
          {invalid ?? 'Không tải được ảnh. Hãy thử lại.'}
        </p>
      )}
    </>
  )
}
