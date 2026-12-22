import { ApiError } from '../api/client.ts'
import type { CategoryNode } from '../api/categories.ts'
import { useCategories } from '../hooks/use-categories.ts'

function CategoryTree({ nodes }: { nodes: CategoryNode[] }) {
  return (
    <ul className="ml-4 list-disc space-y-1">
      {nodes.map((node) => (
        <li key={node.id}>
          {node.name}
          {node.children.length > 0 && <CategoryTree nodes={node.children} />}
        </li>
      ))}
    </ul>
  )
}

export function HomePage() {
  const categories = useCategories()

  return (
    <section aria-labelledby="home-title" className="space-y-6">
      <h1 id="home-title" className="text-3xl font-bold">
        Stride
      </h1>
      <p className="text-neutral-600">Trang chủ bản tĩnh sẽ làm ở WEB-04.</p>

      <div>
        <h2 className="mb-2 text-lg font-semibold">Danh mục</h2>
        {categories.isPending && <p>Đang tải danh mục…</p>}
        {categories.isError && (
          <p role="alert" className="text-red-700">
            Không tải được danh mục: {categories.error.message}
            {categories.error instanceof ApiError && (
              <>
                {' '}
                (<code>{categories.error.code}</code>
                {categories.error.requestId && <>, mã tra cứu {categories.error.requestId}</>})
              </>
            )}
          </p>
        )}
        {categories.isSuccess && <CategoryTree nodes={categories.data} />}
      </div>
    </section>
  )
}
