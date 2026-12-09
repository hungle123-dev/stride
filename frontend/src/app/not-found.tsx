import Link from "next/link";
import { ROUTES } from "@/shared/config/routes";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-4xl font-black uppercase">Không tìm thấy trang</h1>
      <p className="mt-4 text-neutral-700">Đường dẫn không tồn tại hoặc danh mục đã bị ẩn.</p>
      <Link href={ROUTES.home} className="mt-8 inline-block bg-black px-6 py-3 text-sm font-bold text-white uppercase">
        Về trang chủ
      </Link>
    </div>
  );
}
