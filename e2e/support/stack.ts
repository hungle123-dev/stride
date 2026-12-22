import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { join } from 'node:path'
import { PostgreSqlContainer } from '@testcontainers/postgresql'
import { ADMIN, API_PORT, CUSTOMER, WEB_PORT, WEB_URL } from './config.ts'

const ROOT = join(import.meta.dirname, '..', '..')
const API_DIR = join(ROOT, 'apps', 'api')
const WEB_DIR = join(ROOT, 'apps', 'web')
const READY_TIMEOUT_MS = 30_000

export interface Stack {
  stop: () => Promise<void>
}

/**
 * PostgreSQL mới cho mỗi lượt chạy (Testcontainers), migrate và seed, rồi chạy API và web bản build.
 * Không dùng database dev: E2E đặt hàng, trừ kho, nên phải bắt đầu từ cùng một dữ liệu.
 */
export async function startStack(): Promise<Stack> {
  const database = await new PostgreSqlContainer('postgres:17-alpine').start()
  const env = apiEnv(database.getConnectionUri())
  const servers: ChildProcess[] = []
  const stop = async () => {
    await Promise.all(servers.map(stopProcess))
    await database.stop()
  }
  try {
    runPnpm(['exec', 'prisma', 'migrate', 'deploy'], API_DIR, env)
    runPnpm(['exec', 'tsx', 'prisma/seed.ts'], API_DIR, env)
    const api = startNode([join('dist', 'server.js')], API_DIR, env)
    servers.push(api)
    await waitUntilReady(`http://localhost:${API_PORT}/healthz`, api)
    const vite = join(WEB_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
    const webEnv = { ...process.env, API_PROXY_TARGET: `http://localhost:${API_PORT}` }
    const web = startNode(
      [vite, 'preview', '--port', String(WEB_PORT), '--strictPort'],
      WEB_DIR,
      webEnv,
    )
    servers.push(web)
    await waitUntilReady(WEB_URL, web)
  } catch (error) {
    await stop()
    throw error
  }
  return { stop }
}

// Truyền đủ mọi biến: biến môi trường được ưu tiên hơn .env, nên .env của máy dev không lọt vào
function apiEnv(databaseUrl: string): NodeJS.ProcessEnv {
  return {
    ...process.env,
    NODE_ENV: 'test',
    LOG_LEVEL: 'warn',
    PORT: String(API_PORT),
    DATABASE_URL: databaseUrl,
    JWT_SECRET: 'e2e-only-secret-e2e-only-secret-e2e-only-secret',
    WEB_ORIGIN: WEB_URL,
    TRUST_PROXY: '0',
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
