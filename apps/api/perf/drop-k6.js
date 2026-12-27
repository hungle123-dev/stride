/* global __ENV, __VU */
// DROP-03: 1.000 người cùng bấm "Mua ngay" lúc giờ mở, trong khi người khác vẫn đang xem hàng.
// Đạt khi đúng 100 đơn, không 5xx (503 kèm Retry-After được tính riêng) và trang hàng không chậm hẳn.
// Chỉ chạy với bộ đo (compose.perf.yaml). Cách chạy: docs/08-operations.md, "Đo đợt mở bán".
import { check, sleep } from 'k6'
import crypto from 'k6/crypto'
import { SharedArray } from 'k6/data'
import encoding from 'k6/encoding'
import http from 'k6/http'
import { Counter, Trend } from 'k6/metrics'

const BASE = __ENV.API_URL || 'http://localhost:3000'
const SECRET = __ENV.JWT_SECRET
const DROP_ID = __ENV.DROP_ID
const SKUS = (__ENV.SKUS || '').split(',')
// [{ userId, addressId }]: mỗi người dùng ảo là một tài khoản
const buyers = new SharedArray('buyers', () => JSON.parse(open(__ENV.BUYERS)))
// Giây người xem chạy một mình trước khi mở bán, để có số so sánh
const QUIET = 20

const results = new Counter('buy_result')
const buyTime = new Trend('buy_time', true)
const OUTCOMES = [
  'created',
  'sold_out',
  'busy_503',
  'error_5xx',
  'network',
  'unexpected',
  'gave_up',
]

const viewers = (startTime, duration) => ({
  executor: 'constant-vus',
  exec: 'browse',
  vus: 20,
  startTime,
  duration,
  gracefulStop: '30s',
})

// TARGET_IP: gọi thẳng VPS mà vẫn gửi đúng tên máy chủ Nginx chờ
const host = BASE.replace(/^https?:\/\//, '').replace(/[:/].*$/, '')
export const options = {
  ...(__ENV.TARGET_IP && { hosts: { [host]: __ENV.TARGET_IP } }),
  insecureSkipTLSVerify: true,
  setupTimeout: '60s',
  summaryTrendStats: ['p(50)', 'p(95)', 'p(99)', 'max'],
  scenarios: {
    browse_before: viewers('0s', `${QUIET}s`),
    browse_during: viewers(`${QUIET}s`, '30s'),
    buy: {
      executor: 'per-vu-iterations',
      vus: buyers.length,
      iterations: 1,
      startTime: `${QUIET}s`,
      maxDuration: '3m',
    },
  },
  thresholds: {
    'http_req_duration{scenario:browse_before}': ['p(95)<300'],
    'http_req_duration{scenario:browse_during}': ['p(95)<300'],
    ...Object.fromEntries(OUTCOMES.map((o) => [`buy_result{outcome:${o}}`, ['count>=0']])),
    'buy_result{outcome:error_5xx}': ['count==0'],
  },
}

const sign = (userId) => {
  const part = (value) => encoding.b64encode(JSON.stringify(value), 'rawurl')
  const now = Math.floor(Date.now() / 1000)
  const header = part({ alg: 'HS256', kid: crypto.sha256(SECRET, 'hex').slice(0, 8) })
  const body = `${header}.${part({ sub: userId, role: 'CUSTOMER', iat: now, exp: now + 900 })}`
  return `${body}.${crypto.hmac('sha256', SECRET, body, 'base64rawurl')}`
}

export function setup() {
  const cards = http.get(`${BASE}/api/v1/products?group=product`).json('data')
  return { slugs: cards.map((card) => card.productSlug) }
}

export function browse({ slugs }) {
  const get = (path, name) => http.get(`${BASE}/api/v1${path}`, { tags: { name } })
  get('/products?gender=MEN', '/products')
  get(`/products/${slugs[Math.floor(Math.random() * slugs.length)]}`, '/products/:slug')
  get('/drops', '/drops')
  sleep(1)
}

// Trả lời 503 hay mất kết nối thì bấm lại, như người thật; cùng Idempotency-Key nên không thành hai đơn
export default function buy() {
  const { userId, addressId } = buyers[__VU % buyers.length]
  const body = JSON.stringify({
    skuId: SKUS[__VU % SKUS.length],
    addressId,
    shippingMethod: 'STANDARD',
    expectedTotal: Number(__ENV.TOTAL),
  })
  const params = {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sign(userId)}`,
      'Idempotency-Key': `drop-${DROP_ID}-${userId}`,
    },
    tags: { name: 'POST /drops/:id/orders' },
    timeout: '60s',
  }
  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = http.post(`${BASE}/api/v1/drops/${DROP_ID}/orders`, body, params)
    const outcome = outcomeOf(res)
    results.add(1, { outcome })
    check(res, { 'không lỗi 5xx': () => outcome !== 'error_5xx' })
    if (outcome !== 'busy_503' && outcome !== 'network') {
      buyTime.add(res.timings.duration)
      return
    }
    sleep(1 + Math.random() * 4)
  }
  results.add(1, { outcome: 'gave_up' })
}

function outcomeOf({ status, body }) {
  if (status === 201 || status === 200) return 'created'
  if (status === 409 && String(body).includes('OUT_OF_STOCK')) return 'sold_out'
  if (status === 503) return 'busy_503'
  if (status >= 500) return 'error_5xx'
  return status === 0 ? 'network' : 'unexpected'
}

export function handleSummary({ metrics }) {
  const ms = (name) => {
    const v = metrics[name]?.values
    return v
      ? `p50 ${v['p(50)'].toFixed(0)} · p95 ${v['p(95)'].toFixed(0)} · p99 ${v['p(99)'].toFixed(0)} ms`
      : '-'
  }
  const counts = OUTCOMES.map(
    (o) => `${o}=${metrics[`buy_result{outcome:${o}}`]?.values.count ?? 0}`,
  )
  const lines = [
    `mua:              ${ms('buy_time')}`,
    `xem, chưa mở bán: ${ms('http_req_duration{scenario:browse_before}')}`,
    `xem, lúc mở bán:  ${ms('http_req_duration{scenario:browse_during}')}`,
    counts.join('  '),
  ]
  return { stdout: `\n${lines.join('\n')}\n` }
}
