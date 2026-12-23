// Hằng số dùng chung cho cấu hình, phần dựng môi trường và các hành trình.
// Để riêng, không import gì: file cấu hình Playwright nạp file này mà không kéo Testcontainers theo.

// Cổng khác với `pnpm dev` (3000, 5173) để chạy E2E được khi dev server đang mở
export const API_PORT = 3100
export const WEB_PORT = 4173
export const WEB_URL = `http://localhost:${WEB_PORT}`

export const CUSTOMER = { email: 'customer@stride.local', password: 'Customer@12345' }
export const ADMIN = { email: 'admin@stride.local', password: 'Admin@12345' }

// Gọi thẳng API (không qua proxy của web) để dựng dữ liệu trước khi bấm như người dùng
export const API_URL = `http://localhost:${API_PORT}/api/v1`

// Khoá VNPay chỉ dùng cho E2E: hành trình tự ký IPN bằng nó thay VNPay (INF-19). Trang thanh
// toán là tên miền .invalid, không bao giờ phân giải được: trình duyệt bị chặn lại trước khi
// rời máy, nên E2E không gọi sandbox thật kể cả khi chặn ở test hỏng.
export const VNPAY = {
  tmnCode: 'E2ETEST1',
  hashSecret: 'E2EONLYHASHSECRETE2EONLYHASHSEC0',
  paymentUrl: 'https://vnpay.e2e.invalid/paymentv2/vpcpay.html',
}

// run.ts đặt biến này sau khi dựng Mailpit: cổng do Testcontainers chọn
export const MAILPIT_URL = process.env['E2E_MAILPIT_URL'] ?? 'http://localhost:8025'
