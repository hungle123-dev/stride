import { ROUTES } from "@/shared/config/routes";

/** NAV-01 */
export const ANNOUNCEMENTS = [
  {
    short: "MIỄN PHÍ GIAO HÀNG CHO ĐƠN TỪ 1.600.000₫",
    detail: "Áp dụng cho đơn có tạm tính sau giảm giá từ 1.600.000₫. Đơn dưới mức này phí giao hàng là 70.000₫.",
  },
  { short: "ĐỔI TRẢ MIỄN PHÍ TRONG 30 NGÀY", detail: "Sản phẩm chưa qua sử dụng, còn tem nhãn; giày cần còn hộp gốc." },
  {
    short: "THANH TOÁN KHI NHẬN HÀNG (COD) CHO ĐƠN ĐẾN 5.000.000₫",
    detail: "Đơn trên 5.000.000₫ vui lòng thanh toán trực tuyến qua VNPay.",
  },
] as const;

/** NAV-02 */
export const UTILITY_LINKS = [
  { href: ROUTES.stores, label: "Tìm cửa hàng" },
  { href: ROUTES.help, label: "Trợ giúp" },
  { href: ROUTES.wishlist, label: "Danh sách yêu thích" },
  { href: ROUTES.orderLookup, label: "Theo dõi đơn hàng" },
] as const;

/** NAV-09. Category links use the flat URL keys of the seeded tree. */
export const FOOTER_COLUMNS = [
  {
    title: "Sản phẩm",
    links: [
      { label: "Giày", href: "/nam-giay" },
      { label: "Quần áo", href: "/nam-quan-ao" },
      { label: "Phụ kiện", href: "/nam-phu-kien" },
      { label: "Hàng mới về", href: "/nam-moi-ra-mat" },
      { label: "Outlet", href: "/outlet" },
    ],
  },
  {
    title: "Thể thao",
    links: [
      { label: "Chạy bộ", href: "/the-thao-chay-bo" },
      { label: "Bóng đá", href: "/the-thao-bong-da" },
      { label: "Tập luyện", href: "/the-thao-tap-luyen" },
      { label: "Bóng rổ", href: "/the-thao-bong-ro" },
      { label: "Quần vợt", href: "/the-thao-quan-vot" },
    ],
  },
  {
    title: "Bộ sưu tập",
    links: [
      { label: "Heritage", href: "/nhan-hieu-heritage" },
      { label: "Performance", href: "/nhan-hieu-performance" },
      { label: "Sportswear", href: "/nhan-hieu-sportswear" },
      { label: "Outdoor", href: "/nhan-hieu-outdoor" },
    ],
  },
  {
    title: "Hỗ trợ",
    links: [
      { label: "Trợ giúp", href: ROUTES.help },
      { label: "Bảng size", href: `${ROUTES.help}/bang-size` },
      { label: "Giao hàng", href: `${ROUTES.help}/giao-hang` },
      { label: "Đổi trả", href: `${ROUTES.help}/doi-tra` },
      { label: "Tra cứu đơn hàng", href: ROUTES.orderLookup },
    ],
  },
  {
    title: "Công ty",
    links: [
      { label: "Giới thiệu", href: "/gioi-thieu" },
      { label: "Tìm cửa hàng", href: ROUTES.stores },
    ],
  },
] as const;

export const LEGAL_LINKS = [
  { label: "Chính sách bảo mật", href: "/chinh-sach-bao-mat" },
  { label: "Điều khoản sử dụng", href: "/dieu-khoan" },
] as const;
