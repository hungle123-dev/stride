import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { join } from 'node:path'
import { PostgreSqlContainer } from '@testcontainers/postgresql'
import { RedisContainer } from '@testcontainers/redis'
import { GenericContainer, type StartedTestContainer } from 'testcontainers'
import { ADMIN, API_PORT, CUSTOMER, VNPAY, WEB_PORT, WEB_URL } from './config.ts'

const ROOT = join(import.meta.dirname, '..', '..')
const API_DIR = join(ROOT, 'apps', 'api')
const WEB_DIR = join(ROOT, 'apps', 'web')
const READY_TIMEOUT_MS = 30_000
// Cổng metrics riêng cho E2E, để không đụng API, worker của `pnpm dev` (9464, 9465)
const API_METRICS_PORT = API_PORT + 1
const WORKER_METRICS_PORT = API_PORT + 2

export interface Stack {
  /** Giao diện web và API của Mailpit, nơi worker gửi email tới. */
  mailpitUrl: string
  stop: () => Promise<void>
}

interface Containers {
  databaseUrl: string
  redisUrl: string
  smtpUrl: string
  mailpitUrl: string
  all: StartedTestContainer[]
}

/**
 * PostgreSQL, Redis và Mailpit mới cho mỗi lượt chạy (Testcontainers), migrate và seed, rồi chạy
 * API, worker và web bản build. Không dùng hạ tầng dev: E2E đặt hàng, trừ kho, gửi email, nên phải
 * bắt đầu từ cùng một dữ liệu.
 */
export async function startStack(): Promise<Stack> {
  const containers = await startContainers()
  const servers: ChildProcess[] = []
  const stop = async () => {
    await Promise.all(servers.map(stopProcess))
    await Promise.all(containers.all.map((container) => container.stop()))
  }
  try {
    const env = apiEnv(containers)
    runPnpm(['exec', 'prisma', 'migrate', 'deploy'], API_DIR, env)
    runPnpm(['exec', 'tsx', 'prisma/seed.ts'], API_DIR, env)
    await startServer(
      servers,
      [join('dist', 'server.js')],
      API_DIR,
      env,
      `http://localhost:${API_PORT}/healthz`,
    )
    const metricsUrl = `http://localhost:${WORKER_METRICS_PORT}/metrics`
    await startServer(servers, [join('dist', 'worker.js')], API_DIR, env, metricsUrl)
    const vite = join(WEB_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
    const webEnv = { ...process.env, API_PROXY_TARGET: `http://localhost:${API_PORT}` }
    const preview = [vite, 'preview', '--port', String(WEB_PORT), '--strictPort']
    await startServer(servers, preview, WEB_DIR, webEnv, WEB_URL)
  } catch (error) {
    await stop()
    throw error
  }
  return { mailpitUrl: containers.mailpitUrl, stop }
}

async function startContainers(): Promise<Containers> {
  const [database, redis, mailpit] = await Promise.all([
    new PostgreSqlContainer('postgres:17-alpine').start(),
    new RedisContainer('redis:8-alpine').start(),
    new GenericContainer('axllent/mailpit:v1').withExposedPorts(1025, 8025).start(),
  ])
  const host = mailpit.getHost()
  return {
    databaseUrl: database.getConnectionUri(),
    redisUrl: redis.getConnectionUrl(),
    smtpUrl: `smtp://${host}:${mailpit.getMappedPort(1025)}`,
    mailpitUrl: `http://${host}:${mailpit.getMappedPort(8025)}`,
    all: [database, redis, mailpit],
  }
}

/** Chạy một server rồi chờ `readyUrl` trả 200; server được thêm vào `servers` để dừng sau. */
async function startServer(
  servers: ChildProcess[],
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
  readyUrl: string,
): Promise<void> {
  const server = startNode(args, cwd, env)
  servers.push(server)
  await waitUntilReady(readyUrl, server)
}

// Truyền đủ mọi biến: biến môi trường được ưu tiên hơn .env, nên .env của máy dev không lọt vào
function apiEnv(containers: Containers): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NODE_ENV: 'test',
    LOG_LEVEL: 'warn',
    PORT: String(API_PORT),
    METRICS_PORT: String(API_METRICS_PORT),
    WORKER_METRICS_PORT: String(WORKER_METRICS_PORT),
    DATABASE_URL: containers.databaseUrl,
    REDIS_URL: containers.redisUrl,
    SMTP_URL: containers.smtpUrl,
    VNPAY_TMN_CODE: VNPAY.tmnCode,
    VNPAY_HASH_SECRET: VNPAY.hashSecret,
    VNPAY_PAYMENT_URL: VNPAY.paymentUrl,
    // Đối soát chỉ hỏi giao dịch chờ quá 5 phút, lâu hơn một lượt E2E; vẫn trỏ về cổng đóng
    // để có lỡ hỏi cũng không ra ngoài
    VNPAY_API_URL: 'http://127.0.0.1:9/merchant_webapi/api/transaction',
    JWT_SECRET: 'e2e-only-secret-e2e-only-secret-e2e-only-secret',
    WEB_ORIGIN: WEB_URL,
    TRUST_PROXY: '0',
    // Cả bộ test đi từ một IP: khoảng 300 request trong phút đầu, vừa chạm mức mặc định. Giới hạn
    // này có unit test riêng
    RATE_LIMIT_PER_MINUTE: '3000',
    SEED_ADMIN_PASSWORD: ADMIN.password,
    SEED_CUSTOMER_PASSWORD: CUSTOMER.password,
  }
}

// Trên Windows pnpm là file .cmd, phải chạy qua shell
function runPnpm(args: string[], cwd: string, env: NodeJS.ProcessEnv): void {
  execFileSync('pnpm', args, { cwd, env, stdio: 'inherit', shell: process.platform === 'win32' })
}

// Chạy thẳng bằng node, không qua shell, để dừng tiến trình là dừng đúng server
function startNode(args: string[], cwd: string, env: NodeJS.ProcessEnv): ChildProcess {
  return spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'inherit', 'inherit'] })
}

async function waitUntilReady(url: string, server: ChildProcess): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Server cho ${url} đã thoát trước khi sẵn sàng`)
    const ok = await fetch(url).then(
      (response) => response.ok,
      () => false,
    )
    if (ok) return
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`${url} chưa sẵn sàng sau ${READY_TIMEOUT_MS} ms`)
}

function stopProcess(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) return Promise.resolve()
  return new Promise((resolve) => {
    child.once('exit', () => resolve())
    child.kill('SIGTERM')
  })
}
