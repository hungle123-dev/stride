/* global __ENV */
// PERF-01: khách thật tăng dần theo từng bậc tới khi hỏng (p95 > 300 ms hoặc lỗi > 1%), đọc điểm
// gãy ở bậc đầu tiên không đạt; một nhân viên mở trang quản trị suốt lúc đo. Đa số chỉ xem, một
// phần đăng nhập và đặt đơn. Chỉ chạy với bộ đo (compose.perf.yaml), không bắn vào cửa hàng thật.
// Cách chạy: docs/08-operations.md, "Khung bảo trì để đo tải".
import { check, sleep } from 'k6'
import http from 'k6/http'

const BASE = __ENV.API_URL || 'http://localhost:3000'
// Mật khẩu chung của admin và khách mẫu trong bộ đo (PERF_ADMIN_PASSWORD)
const PASSWORD = __ENV.PERF_PASSWORD
// Tỉ lệ lượt của khách đã đăng nhập, và trong đó tỉ lệ đặt đơn
const SIGNED_IN = 0.2
const ORDERING = 0.3
// Bậc người dùng ảo và thời gian mỗi bậc; bậc 20 là mốc NFR-01
const LEVELS = (__ENV.LEVELS || '20,40,80,120,160,200,250,300').split(',').map(Number)
const STEP_SECONDS = Number(__ENV.STEP_SECONDS || 60)

// Kèm số thứ tự: đo lâu thì lặp một bậc nhiều lần (LEVELS=100,100,100) để thấy có chậm dần không
const name = (vus, i) => `step_${i}_vus_${vus}`

const scenarios = {
  staff: {
    executor: 'constant-vus',
    exec: 'staff',
    vus: 1,
    duration: `${LEVELS.length * STEP_SECONDS}s`,
  },
}
const thresholds = {
  // Lỗi tràn lan thì dừng sớm, không cần đẩy tiếp các bậc sau
  http_req_failed: [{ threshold: 'rate<0.2', abortOnFail: true, delayAbortEval: '30s' }],
}
LEVELS.forEach((vus, i) => {
  scenarios[name(vus, i)] = {
    executor: 'constant-vus',
    vus,
    duration: `${STEP_SECONDS}s`,
    startTime: `${i * STEP_SECONDS}s`,
    gracefulStop: '5s',
  }
  // Ngưỡng theo từng bậc để k6 tách số đo của bậc đó (scenario là tag k6 tự gắn)
  thresholds[`http_req_duration{scenario:${name(vus, i)}}`] = ['p(95)<300']
  thresholds[`http_req_failed{scenario:${name(vus, i)}}`] = ['rate<0.01']
  thresholds[`http_reqs{scenario:${name(vus, i)}}`] = ['count>=0']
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
/** `label` gộp các URL có id vào một dòng số đo. */
function call(method, path, { body, token, label, expected = [200], headers = {} } = {}) {
  const res = http.request(method, `${BASE}/api/v1${path}`, body && JSON.stringify(body), {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    tags: { name: `${method} ${label ?? path.replace(/\?.*$/, '')}` },
  })
  check(res, { 'status mong đợi': (r) => expected.includes(r.status) })
  return res
}

/** Lấy sẵn slug sản phẩm để mở trang chi tiết như khách bấm vào thẻ. */
export function setup() {
  const slugs = []
  for (let page = 1; page <= 20; page++) {
    const res = http.get(`${BASE}/api/v1/products?page=${page}&group=product`)
    slugs.push(...res.json('data').map((card) => card.productSlug))
  }
  return { slugs }
}

// Mỗi người dùng ảo giữ phiên của mình, như một trình duyệt. Access token sống 15 phút, nên bài đo
// lâu phải đăng nhập lại trước đó
const SESSION_MS = 10 * 60_000
const sessions = {}
function signIn(email) {
  const current = sessions[email]
  if (current && Date.now() - current.at < SESSION_MS) return current.token
  const token = call('POST', '/auth/login', { body: { email, password: PASSWORD } }).json(
    'accessToken',
  )
  sessions[email] = { token, at: Date.now() }
  return token
}

/** Trang chủ, danh sách có lọc, chi tiết và đánh giá; nghỉ như người thật. */
function browse(slugs) {
  call('GET', '/categories')
  call('GET', '/sports')
  call('GET', `/products?${pick(QUERIES)}`)
  // Bộ lọc không nhận `sort`, `page`: web cũng bỏ hai tham số này khi hỏi số đếm
  const facets = pick(QUERIES)
    .replace(/(^|&)(sort|page)=[^&]*/g, '')
    .replace(/^&/, '')
  if (Math.random() < 0.3) call('GET', `/products/facets?${facets}`)
  sleep(1)
  const slug = pick(slugs)
  const product = call('GET', `/products/${slug}`, { label: '/products/:slug' })
  call('GET', `/products/${slug}/reviews`, { label: '/products/:slug/reviews' })
  sleep(1)
  return product
}

/** Khách quen: xem đơn cũ, bỏ một món vào giỏ, có lúc đặt COD. */
function shop(product) {
  const token = signIn(`perf-${__VU}@stride.local`)
  if (!token) return
  const orders = call('GET', '/orders', { token })
  const code = orders.json('data.0.code')
  if (code) call('GET', `/orders/${code}`, { token, label: '/orders/:code' })
  const sizes = product.json('colorways').flatMap((colorway) => colorway.sizes)
  const size = pick(sizes.filter((s) => s.stockStatus !== 'OUT_OF_STOCK'))
  if (!size) return
  call('PUT', `/cart/items/${size.skuId}`, {
    token,
    body: { quantity: 1 },
    label: '/cart/items/:skuId',
  })
  call('GET', '/cart', { token })
  sleep(1)
  if (Math.random() >= ORDERING) return
  const quote = call('POST', '/checkout/quote', { token, body: {} })
  const addressId = call('GET', '/me/addresses', { token }).json('data.0.id')
  call('POST', '/orders', {
    token,
    body: { addressId, expectedTotal: quote.json('total') },
    headers: { 'Idempotency-Key': `k6-${__VU}-${__ITER}-${Date.now()}` },
    expected: [201],
  })
}

export default function ({ slugs }) {
  const product = browse(slugs)
  if (Math.random() < SIGNED_IN && product.status === 200) shop(product)
}

export function staff() {
  const token = signIn('perf-admin@stride.local')
  call('GET', '/admin/dashboard', { token })
  call('GET', '/admin/orders?status=PENDING', { token, label: '/admin/orders?status' })
  call('GET', '/admin/orders?q=perf-12', { token, label: '/admin/orders?q' })
  call('GET', '/admin/users?q=perf-12', { token, label: '/admin/users?q' })
  sleep(5)
}

export function handleSummary(data) {
  const rows = LEVELS.map((vus, i) => {
    const metric = (key) => data.metrics[`${key}{scenario:${name(vus, i)}}`]?.values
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
