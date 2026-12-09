import Link from "next/link";

export function Hero() {
  return (
    <section className="bg-neutral-100">
      <div className="mx-auto max-w-7xl px-6 py-24 lg:py-32">
        <p className="text-xs font-bold tracking-widest text-neutral-600 uppercase">Bộ sưu tập mới</p>
        <h1 className="mt-3 max-w-2xl text-5xl leading-none font-black tracking-tight uppercase lg:text-7xl">
          Chạy xa hơn mỗi ngày
        </h1>
        <p className="mt-6 max-w-xl text-lg text-neutral-700">
          Giày chạy, quần áo tập luyện và phụ kiện. Chọn đúng size, chắc chắn còn hàng, đổi trả trong 30 ngày.
        </p>
        <Link
          href="/nam-giay-chay-bo"
          className="mt-8 inline-flex items-center gap-3 bg-black px-6 py-4 text-sm font-bold tracking-wide text-white uppercase hover:bg-neutral-800"
        >
          Mua ngay <span aria-hidden>→</span>
        </Link>
      </div>
    </section>
  );
}
