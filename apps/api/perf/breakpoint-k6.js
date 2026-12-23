/* global __ENV */
// PERF-01: tăng người dùng ảo theo từng bậc tới khi hỏng (p95 > 300 ms hoặc lỗi > 1%), đọc điểm
// gãy ở bậc đầu tiên không đạt. Cách chạy: docs/08-operations.md, "Khung bảo trì để đo tải".
import { check, sleep } from 'k6'
import http from 'k6/http'

const BASE = __ENV.API_URL || 'http://localhost:3000'
// Bậc người dùng ảo và thời gian mỗi bậc; bậc 20 là mốc NFR-01
const LEVELS = (__ENV.LEVELS || '20,40,80,120,160,200,250,300').split(',').map(Number)
const STEP_SECONDS = Number(__ENV.STEP_SECONDS || 60)

const name = (vus) => `vus_${String(vus).padStart(3, '0')}`

const scenarios = {}
const thresholds = {
  // Lỗi tràn lan thì dừng sớm, không cần đẩy tiếp các bậc sau
  http_req_failed: [{ threshold: 'rate<0.2', abortOnFail: true, delayAbortEval: '30s' }],
}
LEVELS.forEach((vus, i) => {
  scenarios[name(vus)] = {
    executor: 'constant-vus',
    vus,
    duration: `${STEP_SECONDS}s`,
    startTime: `${i * STEP_SECONDS}s`,
    gracefulStop: '5s',
  }
  // Ngưỡng theo từng bậc để k6 tách số đo của bậc đó (scenario là tag k6 tự gắn)
  thresholds[`http_req_duration{scenario:${name(vus)}}`] = ['p(95)<300']
  thresholds[`http_req_failed{scenario:${name(vus)}}`] = ['rate<0.01']
  thresholds[`http_reqs{scenario:${name(vus)}}`] = ['count>=0']
})

// TARGET_IP: gọi thẳng VPS nhưng vẫn gửi đúng tên miền (SNI, Host), để Nginx nhận request
const host = BASE.replace(/^https?:\/\//, '').replace(/[:/].*$/, '')
export const options = {
  scenarios,
  thresholds,
  summaryTrendStats: ['avg', 'p(50)', 'p(95)', 'p(99)', 'max'],
  ...(__ENV.TARGET_IP && { hosts: { [host]: __ENV.TARGET_IP } }),
  // Chứng chỉ Origin của Cloudflare chỉ Cloudflare tin; đo thẳng thì bỏ qua kiểm chứng chỉ
  insecureSkipTLSVerify: __ENV.INSECURE_TLS === '1',
}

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
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const get = (path) => {
  const res = http.get(`${BASE}/api/v1${path}`, { tags: { name: path.replace(/\?.*$/, '') } })
  check(res, { 'status 200': (r) => r.status === 200 })
  return res
}

/** Lấy sẵn slug sản phẩm để mở trang chi tiết như khách bấm vào thẻ. */
export function setup() {
  const slugs = []
  for (let page = 1; page <= 5; page++) {
    const res = http.get(`${BASE}/api/v1/products?page=${page}`)
    slugs.push(...res.json('data').map((card) => card.productSlug))
  }
  return { slugs }
}

/** Một lượt của khách: xem danh sách có lọc, mở một sản phẩm, đọc đánh giá; nghỉ như người thật. */
export default function ({ slugs }) {
  get(`/products?${pick(QUERIES)}`)
  // Bộ lọc không nhận `sort`, `page`: web cũng bỏ hai tham số này khi hỏi số đếm
  const facets = pick(QUERIES)
    .replace(/(^|&)(sort|page)=[^&]*/g, '')
    .replace(/^&/, '')
  if (Math.random() < 0.3) get(`/products/facets?${facets}`)
  sleep(1)
  const slug = pick(slugs)
  get(`/products/${slug}`)
  get(`/products/${slug}/reviews`)
  sleep(1)
}

export function handleSummary(data) {
  const rows = LEVELS.map((vus) => {
    const metric = (key) => data.metrics[`${key}{scenario:${name(vus)}}`]?.values
    const duration = metric('http_req_duration')
    const failed = metric('http_req_failed')
    const reqs = metric('http_reqs')
    if (!duration) return `${String(vus).padStart(4)}  (không chạy tới)`
    const ok = duration['p(95)'] < 300 && failed.rate < 0.01 ? 'đạt' : 'KHÔNG ĐẠT'
    return [
      String(vus).padStart(4),
      `${(reqs.count / STEP_SECONDS).toFixed(0).padStart(6)} req/s`,
      `p95 ${duration['p(95)'].toFixed(0).padStart(5)} ms`,
      `p99 ${duration['p(99)'].toFixed(0).padStart(5)} ms`,
      `lỗi ${(failed.rate * 100).toFixed(2)}%`,
      ok,
    ].join('  ')
  })
  const table = ['  VU   thông lượng      p95          p99          lỗi', ...rows].join('\n')
  return { stdout: `\n${table}\n`, 'summary.json': JSON.stringify(data, null, 2) }
}
