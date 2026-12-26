// Ma trận truy vết (07-test-plan mục 6): yêu cầu nào trong SRS chưa có test ghi ID trong tên.

export type Priority = 'P0' | 'P1'

export interface Requirement {
  id: string
  kind: 'FR' | 'NFR' | 'BR'
  /** Mốc phải có test; undefined với BR (SRS không gắn mốc cho luật nghiệp vụ). */
  milestone: string | undefined
  priority: Priority
  /** false khi SRS đo bằng công cụ khác (k6, Lighthouse, coverage, review): không đòi tên test. */
  measuredByTest: boolean
}

/** Mốc của từng nhóm FR, theo 09-roadmap mục 1. */
export const FR_AREA_MILESTONE: Record<string, string> = {
  CAT: 'M1',
  AUTH: 'M2',
  CART: 'M3',
  ORD: 'M3',
  ADM: 'M4',
  PAY: 'M5',
  NTF: 'M5',
  FAV: 'M7',
  REV: 'M7',
  RET: 'M7',
  DROP: 'M8',
}

const ID_PATTERN = /\b(?:FR-[A-Z]+-\d{2}|NFR-\d{2}|BR-\d{2})\b/g
const LEADING_ID = /^(?:[A-Z]+-)?[A-Z0-9]+-\d+\b/

function cells(line: string): string[] {
  return line
    .split('|')
    .slice(1, -1)
    .map((cell) => cell.trim())
}

/** Ưu tiên của từng user story: bảng "| US-01 | … | P0 | … |" trong PRD. */
export function parseStoryPriorities(prd: string): Map<string, Priority> {
  const priorities = new Map<string, Priority>()
  for (const line of prd.split('\n')) {
    const row = cells(line)
    const story = row[0]
    const priority = row.find((cell) => cell === 'P0' || cell === 'P1')
    if (story && /^US-\d{2}$/.test(story) && priority) priorities.set(story, priority as Priority)
  }
  return priorities
}

/** "US-09, 10" → ["US-09", "US-10"]. Mã story của lộ trình (ADM-16) không phải user story. */
function storyIds(cell: string): string[] {
  if (!cell.startsWith('US-')) return []
  return [...cell.matchAll(/(?:US-)?(\d{2})/g)].map((match) => `US-${match[1]}`)
}

/** Mốc đầu tiên trong ô, ví dụ "M1, M7" → "M1". */
function firstMilestone(cell: string | undefined): string | undefined {
  return cell?.match(/M\d+(?:\.\d+)?/)?.[0]
}

/** Đọc mọi yêu cầu có ID ở cột đầu của một bảng trong SRS. */
export function parseRequirements(srs: string, priorities: Map<string, Priority>): Requirement[] {
  const requirements: Requirement[] = []
  for (const line of srs.split('\n')) {
    const row = cells(line)
    const id = row[0]
    if (!id) continue

    const fr = id.match(/^FR-([A-Z]+)-\d{2}$/)
    if (fr) {
      // Yêu cầu là P0 khi có ít nhất một story P0, và câu yêu cầu không tự ghi (P1)
      const stories = storyIds(row.at(-1) ?? '')
      const isP0 =
        stories.some((story) => priorities.get(story) === 'P0') && !row[1]?.includes('(P1)')
      requirements.push({
        id,
        kind: 'FR',
        milestone: FR_AREA_MILESTONE[fr[1]!],
        priority: isP0 ? 'P0' : 'P1',
        measuredByTest: true,
      })
    } else if (/^NFR-\d{2}$/.test(id)) {
      // Cột "Cách đo": chỉ NFR đo bằng test mới cần test ghi ID trong tên
      const measuredByTest = /\btest\b/i.test(row[2] ?? '')
      requirements.push({
        id,
        kind: 'NFR',
        milestone: firstMilestone(row.at(-1)),
        priority: 'P0',
        measuredByTest,
      })
    } else if (/^BR-\d{2}$/.test(id)) {
      requirements.push({
        id,
        kind: 'BR',
        milestone: undefined,
        priority: 'P0',
        measuredByTest: true,
      })
    }
  }
  return requirements
}

/** "**Mốc hiện tại:** M1" trong 09-roadmap. */
export function parseCurrentMilestone(roadmap: string): string {
  const match = roadmap.match(/\*\*Mốc hiện tại:\*\*\s*(M\d+(?:\.\d+)?)/)
  if (!match) throw new Error('Không tìm thấy dòng "**Mốc hiện tại:** Mx" trong 09-roadmap')
  return match[1]!
}

/**
 * ID xuất hiện trong tên test: tham số chuỗi đầu tiên của it/test/describe (kể cả .each, .skip…).
 * Đối số của `.each(…)` được có ngoặc lồng tới ba cấp, ví dụ `Array.from({ length: n }, (_, i) => i)`.
 * Comment trong file test không được tính.
 */
export function findTestedIds(source: string): Set<string> {
  const ids = new Set<string>()
  for (const { title } of testCalls(source)) {
    for (const [id] of title.matchAll(ID_PATTERN)) ids.add(id)
  }
  return ids
}

/**
 * Tên `it`/`test` không mở đầu bằng một mã (10-quy-uoc-code mục 4): mã yêu cầu như `FR-ORD-02`
 * hoặc mã story, kịch bản như `WEB-05`, `INF-01`, `E2E-1`. Có test như vậy thì `pnpm trace` thoát mã 1, cả trên CI.
 */
export function findTestsWithoutId(source: string): string[] {
  return testCalls(source)
    .filter(({ kind, title }) => kind !== 'describe' && !LEADING_ID.test(title))
    .map(({ title }) => title)
}

// Tên là chuỗi đầu tiên sau `it(`, `it.each(…)(`, `describe.skip(`…
const TEST_CALL =
  /\b(it|test|describe)((?:\.\w+)*)(?:\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?\(\s*(['"`])((?:\\.|(?!\3)[^\\])*)\3/g

// `test.describe` của Playwright là một nhóm, không phải một test
function testCalls(source: string): { kind: string; title: string }[] {
  return [...source.matchAll(TEST_CALL)].map(([, name, modifiers, , title]) => ({
    kind: modifiers?.includes('.describe') === true ? 'describe' : (name ?? ''),
    title: title ?? '',
  }))
}

/** M4.5 → 4.5, để so sánh mốc. */
export function milestoneRank(milestone: string): number {
  return Number(milestone.slice(1))
}

export interface TraceReport {
  covered: Requirement[]
  /** P0 tới hạn mà chưa có test (mốc trước, và mốc hiện tại nếu includeCurrent). */
  blocking: Requirement[]
  /** Chưa có test nhưng chưa tới hạn (mốc sau, P1, hoặc BR). */
  pending: Requirement[]
  /** Đo bằng công cụ khác ngoài test (k6, Lighthouse, coverage, review). */
  measuredElsewhere: Requirement[]
}

export interface ReportOptions {
  /**
   * false: chỉ chặn mốc đã qua; mốc đang làm thì liệt kê ở `pending`.
   * CI dùng false, để PR giữa mốc không bị đỏ vì những story chưa tới lượt.
   */
  includeCurrent: boolean
}

export function buildReport(
  requirements: readonly Requirement[],
  tested: ReadonlySet<string>,
  currentMilestone: string,
  options: ReportOptions = { includeCurrent: true },
): TraceReport {
  const limit = milestoneRank(currentMilestone)
  const report: TraceReport = { covered: [], blocking: [], pending: [], measuredElsewhere: [] }
  for (const requirement of requirements) {
    if (tested.has(requirement.id)) {
      report.covered.push(requirement)
      continue
    }
    if (!requirement.measuredByTest) {
      report.measuredElsewhere.push(requirement)
      continue
    }
    const due =
      requirement.priority === 'P0' &&
      requirement.milestone !== undefined &&
      (options.includeCurrent
        ? milestoneRank(requirement.milestone) <= limit
        : milestoneRank(requirement.milestone) < limit)
    ;(due ? report.blocking : report.pending).push(requirement)
  }
  return report
}
