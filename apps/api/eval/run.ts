import { execFileSync } from 'node:child_process'
import { PostgreSqlContainer } from '@testcontainers/postgresql'
import { buildCatalog } from '../prisma/seed/catalog.ts'
import { GROUPS, HELD_OUT, TUNING, type Group, type Question } from './questions.ts'
import { ndcg, sellable, summarize, TOP, type Answer, type Summary } from './score.ts'

// Chấm điểm tìm kiếm trên database riêng chỉ có dữ liệu mẫu (docs/07-test-plan.md mục 4.7):
//   pnpm search:eval            40 câu để chỉnh, in từng câu chưa tốt
//   pnpm search:eval --final    60 câu cất riêng, chỉ in điểm chung
const final = process.argv.includes('--final')
/** Mốc cố định, để nhãn "Mới" và thứ tự không đổi theo ngày chạy. */
const NOW = new Date('2026-12-22T00:00:00.000Z')
const print = (text: string): void => void process.stdout.write(`${text}\n`)

const row = (label: string, s: Summary): string =>
  `| ${label} | ${s.questions} | ${s.ndcg.toFixed(3)} | ${s.recall.toFixed(3)} | ${Math.round(s.empty * 100)}% |`

function report(answers: readonly Answer[]): void {
  print(`\n| Nhóm | Số câu | nDCG@${TOP} | recall@${TOP} | Không ra gì |\n|---|---|---|---|---|`)
  for (const group of Object.keys(GROUPS) as Group[]) {
    const part = answers.filter((a) => a.group === group)
    const s = summarize(part)
    if (group === 'absent') {
      print(
        `| ${GROUPS[group]} | ${s.questions} | – | – | ${Math.round(s.empty * 100)}% (cao là tốt) |`,
      )
    } else print(row(GROUPS[group], s))
  }
  print(row('**Chung**, trừ "Không bán"', summarize(sellable(answers))))
}

const container = await new PostgreSqlContainer('postgres:17-alpine').start()
try {
  process.env['DATABASE_URL'] = container.getConnectionUri()
  process.env['NODE_ENV'] = 'test'
  process.env['LOG_LEVEL'] ??= 'silent'
  process.env['JWT_SECRET'] ??= 'eval-only-secret-eval-only-secret-eval-only'
  process.env['TOTP_ENCRYPTION_KEY'] ??= Buffer.alloc(32, 7).toString('base64')
  process.env['REDIS_URL'] ??= 'redis://127.0.0.1:1'
  process.env['SMTP_URL'] ??= 'smtp://127.0.0.1:1'
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    stdio: 'pipe',
    shell: process.platform === 'win32',
  })
  // config.ts đọc env ngay khi được import, nên chỉ import sau khi có địa chỉ database
  const { prisma } = await import('../src/shared/infra/prisma.ts')
  const { seedCatalog } = await import('../prisma/seed/catalog.ts')
  const { listProducts } = await import('../src/modules/catalog/services/product.service.ts')
  await seedCatalog(prisma, 'default')

  const codeOf = new Map(
    buildCatalog('default').colorways.map((c) => {
      const styleCode = String(c['style_code'])
      return [styleCode, styleCode.split('-')[0]!]
    }),
  )
  const answer = async (question: Question): Promise<Answer> => {
    const page = await listProducts(
      { q: question.q, group: 'product', sort: 'featured', page: 1, limit: TOP } as Parameters<
        typeof listProducts
      >[0],
      NOW,
    )
    return { ...question, found: page.data.map((card) => codeOf.get(card.styleCode)!) }
  }
  const answers: Answer[] = []
  for (const question of final ? HELD_OUT : TUNING) answers.push(await answer(question))

  if (!final) {
    for (const a of answers) {
      const right = a.group === 'absent' ? a.found.length === 0 : ndcg(a.found, a.grades) >= 0.9
      if (right) continue
      const want = Object.entries(a.grades).map(([code, grade]) => `${code}:${grade}`)
      print(
        `✗ ${a.q}\n    cần ${want.join(' ') || '(không gì)'}\n    ra  ${a.found.join(' ') || '(không gì)'}`,
      )
    }
  }
  report(answers)
  await prisma.$disconnect()
} finally {
  await container.stop()
}
