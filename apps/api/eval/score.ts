import type { Group, Question } from './questions.ts'

/** Chỉ tính 10 món đầu: khách hiếm khi xem quá đó. */
export const TOP = 10

/** Món hợp nhất đáng giá gấp nhiều lần món tạm được (3 → 7, 2 → 3, 1 → 1), đứng sau thì bớt giá trị. */
const gain = (grade: number, index: number): number => (2 ** grade - 1) / Math.log2(index + 2)
const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0)
const mean = (values: number[]): number => (values.length === 0 ? 0 : sum(values) / values.length)

/** nDCG@10: 1 là thứ tự tốt nhất có thể, 0 là không có món nào hợp. */
export function ndcg(found: readonly string[], grades: Question['grades']): number {
  const best = Object.values(grades).toSorted((a, b) => b - a)
  const ideal = sum(best.slice(0, TOP).map(gain))
  return ideal === 0 ? 0 : sum(found.slice(0, TOP).map((c, i) => gain(grades[c] ?? 0, i))) / ideal
}

/** Bao nhiêu phần món thật sự hợp (từ 2 điểm) nằm trong 10 món đầu. */
export function recall(found: readonly string[], grades: Question['grades']): number {
  const good = Object.keys(grades).filter((code) => grades[code]! >= 2)
  return good.length === 0
    ? 0
    : good.filter((c) => found.slice(0, TOP).includes(c)).length / good.length
}

export interface Answer extends Question {
  /** Mã mẫu hàng máy trả về, theo thứ tự */
  found: string[]
}

export interface Summary {
  questions: number
  ndcg: number
  recall: number
  /** Tỉ lệ câu không ra món nào. Với nhóm "Không bán" thì cao mới là tốt */
  empty: number
}

export function summarize(answers: readonly Answer[]): Summary {
  return {
    questions: answers.length,
    ndcg: mean(answers.map((a) => ndcg(a.found, a.grades))),
    recall: mean(answers.map((a) => recall(a.found, a.grades))),
    empty: mean(answers.map((a) => (a.found.length === 0 ? 1 : 0))),
  }
}

/** Điểm chung bỏ nhóm "Không bán": nhóm đó không có món nào để xếp hạng. */
export const sellable = <T extends { group: Group }>(items: readonly T[]): T[] =>
  items.filter((item) => item.group !== 'absent')
