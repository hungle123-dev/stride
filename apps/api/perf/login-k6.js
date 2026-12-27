/* global __ENV */
// PERF-09: băm mật khẩu cố ý tốn CPU, nên nhiều người cùng đăng nhập có kéo chậm người đang xem
// không? 20 người xem suốt lúc đo, số lượt đăng nhập mỗi giây tăng theo bậc. Chỉ chạy với bộ đo
// (compose.perf.yaml). Cách chạy: docs/08-operations.md, "Khung bảo trì để đo tải".
import { check, sleep } from 'k6'
import exec from 'k6/execution'
import http from 'k6/http'

const BASE = __ENV.API_URL || 'http://localhost:3000'
const PASSWORD = __ENV.PERF_PASSWORD
const RATES = (__ENV.RATES || '0,20,40,80,120').split(',').map(Number)
const STEP_SECONDS = Number(__ENV.STEP_SECONDS || 10)
// Tài khoản của bậc i bắt đầu từ i × chừng này: mỗi lượt một khách khác, không chạm giới hạn 5 lần
const ACCOUNTS_PER_LEVEL = 3000

const scenarios = {}
const thresholds = {}
RATES.forEach((rate, i) => {
  const timing = { duration: `${STEP_SECONDS}s`, startTime: `${i * STEP_SECONDS}s` }
  scenarios[`browse_${i}`] = { executor: 'constant-vus', exec: 'browse', vus: 20, ...timing }
  thresholds[`http_req_duration{scenario:browse_${i}}`] = ['p(95)<300']
  if (rate === 0) return
  scenarios[`login_${i}`] = {
    executor: 'constant-arrival-rate',
    exec: 'login',
    rate,
    preAllocatedVUs: rate * 5,
    env: { LEVEL: String(i) },
    ...timing,
  }
  thresholds[`http_req_duration{scenario:login_${i}}`] = ['p(95)<1000']
  thresholds[`http_req_failed{scenario:login_${i}}`] = ['rate<0.01']
  thresholds[`http_reqs{scenario:login_${i}}`] = ['count>=0']
})

const host = BASE.replace(/^https?:\/\//, '').replace(/[:/].*$/, '')
export const options = {
  scenarios,
  thresholds,
  summaryTrendStats: ['p(50)', 'p(95)', 'p(99)'],
  ...(__ENV.TARGET_IP && { hosts: { [host]: __ENV.TARGET_IP } }),
  insecureSkipTLSVerify: __ENV.INSECURE_TLS === '1',
}

export function browse() {
  http.get(`${BASE}/api/v1/products?gender=MEN`)
  http.get(`${BASE}/api/v1/drops`)
  sleep(1)
}

export function login() {
  const account = Number(__ENV.LEVEL) * ACCOUNTS_PER_LEVEL + exec.scenario.iterationInTest + 1
  const body = JSON.stringify({ email: `perf-${account}@stride.local`, password: PASSWORD })
  const res = http.post(`${BASE}/api/v1/auth/login`, body, {
    headers: { 'Content-Type': 'application/json' },
  })
  check(res, { 'đăng nhập được': (r) => r.status === 200 })
}

export function handleSummary({ metrics }) {
  const values = (metric, scenario) => metrics[`${metric}{scenario:${scenario}}`]?.values
  const ms = (v) => (v ? `p95 ${v['p(95)'].toFixed(0)} · p99 ${v['p(99)'].toFixed(0)} ms` : '-')
  const rows = RATES.map((rate, i) => {
    const done = (values('http_reqs', `login_${i}`)?.count ?? 0) / STEP_SECONDS
    const failed = (values('http_req_failed', `login_${i}`)?.rate ?? 0) * 100
    return [
      `${rate} lượt/s (xong ${done.toFixed(1)}/s, lỗi ${failed.toFixed(1)}%)`,
      `đăng nhập ${ms(values('http_req_duration', `login_${i}`))}`,
      `người xem ${ms(values('http_req_duration', `browse_${i}`))}`,
    ].join('  |  ')
  })
  // k6 không kịp cấp người dùng ảo: tải thật thấp hơn tải định bắn
  const dropped = metrics.dropped_iterations?.values.count ?? 0
  return { stdout: `\n${rows.join('\n')}\nlượt không bắn kịp: ${dropped}\n` }
}
