import { PrismaPg } from '@prisma/adapter-pg'

type Adapter = Awaited<ReturnType<PrismaPg['connect']>>
type Transaction = Awaited<ReturnType<Adapter['startTransaction']>>

// Prisma có thể tải nhiều quan hệ song song trên cùng một kết nối pg.
// Chỉ xếp hàng trong từng transaction. Các kết nối khác vẫn chạy song song.
function serialize(transaction: Transaction): Transaction {
  let tail = Promise.resolve()
  function enqueue<T>(run: () => Promise<T>): Promise<T> {
    const result = tail.then(run)
    // Trả nguyên lỗi cho Prisma nhưng vẫn cho phép ROLLBACK chạy tiếp.
    tail = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }

  const query = transaction.queryRaw.bind(transaction)
  const execute = transaction.executeRaw.bind(transaction)
  const commit = transaction.commit.bind(transaction)
  const rollback = transaction.rollback.bind(transaction)
  transaction.queryRaw = (sql) => enqueue(() => query(sql))
  transaction.executeRaw = (sql) => enqueue(() => execute(sql))
  transaction.commit = () => enqueue(commit)
  transaction.rollback = () => enqueue(rollback)
  return transaction
}

export class TransactionPg extends PrismaPg {
  override async connect(): Promise<Adapter> {
    const adapter = await super.connect()
    const start = adapter.startTransaction.bind(adapter)
    adapter.startTransaction = async (level) => serialize(await start(level))
    return adapter
  }
}
