import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const font = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700", "900"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: { default: "STRIDE — Giày & đồ thể thao", template: "%s | STRIDE" },
  description: "Giày, quần áo và phụ kiện thể thao. Miễn phí giao hàng từ 1.600.000₫, đổi trả 30 ngày.",
};

/** Root: document, font, metadata only. Each area (storefront now, admin from M2) has its own layout. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${font.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
