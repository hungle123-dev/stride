import { Button } from '@/components/ui/button.tsx'

/**
 * Lỗi không ngờ khi hiện trang. Hay gặp nhất: Stride vừa cập nhật nên file của bản cũ không còn;
 * tải lại là lấy bản mới. Không dùng layout hay dữ liệu nào, vì chính chúng có thể là thứ bị lỗi.
 */
export function ErrorPage() {
  return (
    <main className="mx-auto max-w-120 space-y-6 px-6 py-30 text-center">
      <title>Có lỗi xảy ra | Stride</title>
      <h1 className="text-3xl font-medium">Trang này chưa mở được</h1>
      <p className="text-neutral-600">
        Có thể Stride vừa cập nhật hoặc mạng bị gián đoạn. Tải lại trang thường là xong; giỏ hàng
        của bạn vẫn còn.
      </p>
      <div className="flex justify-center gap-3">
        <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
        {/* Liên kết thường, không qua router: tải lại cả ứng dụng */}
        <a href="/" className="inline-flex items-center px-4 font-medium underline">
          Về trang chủ
        </a>
      </div>
    </main>
  )
}
