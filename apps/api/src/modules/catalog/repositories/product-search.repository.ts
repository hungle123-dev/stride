import { Prisma } from '../../../generated/prisma/client.ts'
import { escapeLikePattern } from '../../../shared/models/search.ts'

type Sql = Prisma.Sql

/** So từ đầu từ, để "áo" không ra "cổ cao". */
const startsWord = (word: string): Sql => Prisma.sql`${`% ${escapeLikePattern(word)}%`}`

/** Từ ngắn hay mã có số thì sai một chữ đã là món khác: "hồng" với "bóng", "saf-001" với "saf-002". */
const CAN_BE_TYPO = /^[a-z]{5,}$/

/**
 * Phối màu `c` có từ này. Cả kho không có thì coi là gõ sai, nhận từ chỉ khác một chữ: "stiker" ra
 * Striker, mà gõ đúng "striker" không lẫn "stride". Đảo hai chữ cái tính là khác hai chữ, không nhận.
 */
export function wordCondition(word: string): Sql {
  const exact = Prisma.sql`c.search_text LIKE ${startsWord(word)}`
  if (!CAN_BE_TYPO.test(word)) return exact
  return Prisma.sql`(${exact} OR (
    NOT EXISTS (SELECT 1 FROM colorways any_c WHERE any_c.search_text LIKE ${startsWord(word)})
    AND EXISTS (
      SELECT 1 FROM string_to_table(c.search_text, ' ') AS known(word)
      WHERE levenshtein_less_equal(known.word, ${word}, 1) <= 1
    )
  ))`
}

/** Số từ khách gõ nằm trong tên mẫu `p`: khớp tên đứng trước khớp danh mục, màu, môn. */
export function nameScore(words: string[]): Sql {
  const hits = words.map(
    (word) => Prisma.sql`(' ' || unaccent(lower(p.name)) LIKE ${startsWord(word)})::int`,
  )
  return hits.length === 0 ? Prisma.sql`0` : Prisma.join(hits, ' + ')
}
