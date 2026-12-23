import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, openSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Đo tải của M6 (docs/11-nhat-ky-hieu-nang.md). Ba lệnh:
//   setup  migrate, bật pg_stat_statements, seed lớn vào PostgreSQL của profile `perf`
//   api    chạy API bản build (`pnpm build` trước) trỏ vào database đó
//   load   tăng dần người dùng ảo bằng k6, in bảng số đo và các truy vấn tốn thời gian nhất
// Database và cổng riêng, để đo được trong khi `pnpm dev` đang chạy và không đè dữ liệu dev.

const API_DIR = join(import.meta.dirname, '..')
const RESULTS_DIR = join(import.meta.dirname, 'results')
const DATABASE_URL = 'postgresql://stride:stride@localhost:55433/stride_perf'
const DB_CONTAINER = 'stride-local-postgres-perf-1'
const PORT = 3200
const METRICS_PORT = 3201
const DEFAULT_LEVELS = [20, 50, 100, 200, 400]
const DURATION_SECONDS = 30

const perfEnv: NodeJS.ProcessEnv = {
  ...process.env,
  DATABASE_URL,
  // production như khi chạy thật: log JSON, không pino-pretty; vì vậy cần secret khác giá trị mẫu
  NODE_ENV: 'production',
  JWT_SECRET: randomBytes(32).toString('hex'),
  VNPAY_TMN_CODE: 'PERFTEST',
  VNPAY_HASH_SECRET: randomBytes(16).toString('hex'),
  PORT: String(PORT),
  METRICS_PORT: String(METRICS_PORT),
  // k6 gửi mọi request từ một IP; giới hạn chung 300/phút sẽ chặn ngay từ giây đầu
  RATE_LIMIT_PER_MINUTE: '100000000',
}

function run(command: string, args: string[], env = perfEnv): void {
  execFileSync(command, args, {
    cwd: API_DIR,
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
}

function psql(sql: string): string {
  return execFileSync(
    'docker',
    ['exec', DB_CONTAINER, 'psql', '-U', 'stride', '-d', 'stride_perf', '-AtF', '\t', '-c', sql],
    { encoding: 'utf8' },
  )
}

function setup(): void {
  run('pnpm', ['exec', 'prisma', 'migrate', 'deploy'])
  psql('CREATE EXTENSION IF NOT EXISTS pg_stat_statements')
  run('pnpm', ['exec', 'tsx', '--env-file-if-exists=../../.env', 'prisma/seed.ts'], {
    ...perfEnv,
    SEED_SCALE: 'large',
  })
  process.stdout.write(`${psql('SELECT count(*) FROM colorways').trim()} colorways\n`)
  process.stdout.write(`${psql('SELECT count(*) FROM skus').trim()} skus\n`)
}

function api(): void {
  // Log mỗi request ghi ra tệp như stdout của container khi chạy thật; in ra terminal
  // Windows chậm hơn nhiều và sẽ thành chỗ nghẽn giả
  mkdirSync(RESULTS_DIR, { recursive: true })
  const log = openSync(join(RESULTS_DIR, 'api.log'), 'w')
  const child = spawn(process.execPath, [join('dist', 'server.js')], {
    cwd: API_DIR,
    env: perfEnv,
    stdio: ['ignore', log, 'inherit'],
  })
  process.stdout.write(`API: http://localhost:${PORT}, log ở perf/results/api.log\n`)
  child.on('exit', (code) => process.exit(code ?? 0))
}

interface LevelResult {
  vus: number
  rps: number
  p95: number
  p99: number
  failed: number
  apiCpu: number
  dbCpu: number
}

/** Giây CPU tiến trình API đã dùng, đọc từ metrics mặc định của prom-client. */
async function apiCpuSeconds(): Promise<number> {
  // Mỗi lần đọc một kết nối mới: kết nối giữ lại từ trước lượt k6 30 giây đã bị server đóng
  const res = await fetch(`http://localhost:${METRICS_PORT}/metrics`, {
    headers: { connection: 'close' },
  })
  const text = await res.text()
  const line = text.split('\n').find((entry) => entry.startsWith('process_cpu_seconds_total '))
  return Number(line?.split(' ')[1] ?? Number.NaN)
}

/** Giây CPU container PostgreSQL đã dùng (cgroup v2), cho mọi tiến trình con của nó. */
function dbCpuSeconds(): number {
  const stat = execFileSync('docker', ['exec', DB_CONTAINER, 'cat', '/sys/fs/cgroup/cpu.stat'], {
    encoding: 'utf8',
  })
  const usage = /^usage_usec (\d+)$/m.exec(stat)?.[1]
  return Number(usage) / 1_000_000
}

function runK6(vus: number): Record<string, Record<string, number>> {
  const script = readFileSync(join(import.meta.dirname, 'products-k6.js'))
  const summary = `summary-${vus}.json`
  spawnSync(
    'docker',
    [
      'run',
      '--rm',
      '-i',
      '-v',
      `${RESULTS_DIR}:/out`,
      '-e',
      `API_URL=http://host.docker.internal:${PORT}`,
      '-e',
      `VUS=${vus}`,
      '-e',
      `DURATION=${DURATION_SECONDS}s`,
      'grafana/k6',
      'run',
      '--quiet',
      '--summary-trend-stats=avg,p(95),p(99),max',
      `--summary-export=/out/${summary}`,
      '-',
    ],
    // k6 thoát mã 99 khi vượt ngưỡng NFR-01; ở đây chỉ cần số đo, nên không coi là lỗi
    { input: script, stdio: ['pipe', 'ignore', 'inherit'] },
  )
  const parsed = JSON.parse(readFileSync(join(RESULTS_DIR, summary), 'utf8')) as {
    metrics: Record<string, Record<string, number>>
  }
  return parsed.metrics
}

async function measure(vus: number): Promise<LevelResult> {
  const [api0, db0] = [await apiCpuSeconds(), dbCpuSeconds()]
  const metrics = runK6(vus)
  const [api1, db1] = [await apiCpuSeconds(), dbCpuSeconds()]
  const duration = metrics['http_req_duration'] ?? {}
  return {
    vus,
    rps: metrics['http_reqs']?.['rate'] ?? 0,
    p95: duration['p(95)'] ?? 0,
    p99: duration['p(99)'] ?? 0,
    failed: metrics['http_req_failed']?.['value'] ?? 0,
    apiCpu: (api1 - api0) / DURATION_SECONDS,
    dbCpu: (db1 - db0) / DURATION_SECONDS,
  }
}

function row(result: LevelResult): string {
  // NFR-01: p95 ≤ 300 ms, p99 ≤ 800 ms, lỗi < 1%
  const broken = result.p95 > 300 || result.p99 > 800 || result.failed >= 0.01
  const cells = [
    result.vus,
    result.rps.toFixed(0),
    `${result.p95.toFixed(0)} ms`,
    `${result.p99.toFixed(0)} ms`,
    `${(result.failed * 100).toFixed(2)}%`,
    result.apiCpu.toFixed(2),
    result.dbCpu.toFixed(2),
    broken ? '✗' : '✓',
  ]
  return `| ${cells.join(' | ')} |`
}

const TOP_QUERIES = `
  SELECT calls, round(total_exec_time)::int AS total_ms, round(mean_exec_time::numeric, 2) AS mean_ms,
         left(regexp_replace(query, '\\s+', ' ', 'g'), 120)
  FROM pg_stat_statements
  WHERE query NOT ILIKE '%pg_stat_statements%'
  ORDER BY total_exec_time DESC LIMIT 5`

async function load(levels: number[]): Promise<void> {
  mkdirSync(RESULTS_DIR, { recursive: true })
  psql('SELECT pg_stat_statements_reset()')
  const out = (text: string) => process.stdout.write(`${text}\n`)
  out(
    '| Người dùng ảo | Request/s | p95 | p99 | Lỗi | CPU API (nhân) | CPU PostgreSQL (nhân) | NFR-01 |',
  )
  out('|---|---|---|---|---|---|---|---|')
  for (const vus of levels) out(row(await measure(vus)))
  out('\nTruy vấn tốn thời gian nhất (calls, tổng ms, trung bình ms, câu lệnh):')
  out(psql(TOP_QUERIES))
}

const [command, ...rest] = process.argv.slice(2)
if (command === 'setup') setup()
else if (command === 'api') api()
else if (command === 'load') {
  await load(rest.length > 0 ? rest.map(Number) : DEFAULT_LEVELS)
} else {
  process.stderr.write('Dùng: perf/run.ts setup | api | load [số người dùng ảo…]\n')
  process.exit(1)
}
