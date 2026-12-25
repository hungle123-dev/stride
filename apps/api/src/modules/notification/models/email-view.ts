/** Dữ liệu của một email, đủ cho cả bản HTML (templates/email.hbs) và bản text. */
export interface EmailView {
  subject: string
  heading: string
  greeting: string
  paragraphs: string[]
  button: { label: string; url: string }
  footnote?: string
  order?: {
    code: string
    /** Tiến trình đơn; đơn đã huỷ thì không có. */
    steps?: { label: string; done: boolean }[]
    items: {
      name: string
      detail: string
      quantity: number
      total: string
      imageUrl: string | null
    }[]
    totals: { label: string; value: string; strong?: boolean }[]
    address: string[]
  }
}
