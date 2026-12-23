/* global __ENV */
// NFR-01 (docs/02-srs.md): GET /products với tối đa 3 bộ lọc, 20 người dùng đồng thời,
// seed lớn (SEED_SCALE=large). Cách chạy: docs/08-operations.md mục "Đo tải".
import { check } from 'k6'
import http from 'k6/http'

const BASE = __ENV.API_URL || 'http://localhost:3000'
// TARGET_IP, INSECURE_TLS: đo thẳng VPS, như breakpoint-k6.js
const host = BASE.replace(/^https?:\/\//, '').replace(/[:/].*$/, '')

export const options = {
  ...(__ENV.TARGET_IP && { hosts: { [host]: __ENV.TARGET_IP } }),
  insecureSkipTLSVerify: __ENV.INSECURE_TLS === '1',
  vus: 20,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<300', 'p(99)<800'],
    http_req_failed: ['rate<0.01'],
  },
}

// Trộn các dạng truy vấn khách hay dùng: không lọc, 1–3 bộ lọc, tìm kiếm, sắp xếp, trang sau
const QUERIES = [
  '',
  'gender=MEN',
  'category=giay&size=42',
  'gender=WOMEN&color=BLACK,WHITE&sort=price_asc',
  'q=den&onSale=true',
  'category=quan-ao&maxPrice=1000000&sort=newest',
  'sport=chay-bo&size=42&gender=MEN',
  'page=3',
]

export default function () {
  const query = QUERIES[Math.floor(Math.random() * QUERIES.length)]
  const res = http.get(`${BASE}/api/v1/products?${query}`)
  check(res, { 'status 200': (r) => r.status === 200 })
}
