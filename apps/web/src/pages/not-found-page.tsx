import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">Không tìm thấy trang</h1>
      <Link to="/" className="underline">
        Về trang chủ
      </Link>
    </section>
  )
}
