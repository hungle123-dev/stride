import { useId } from 'react'
import { FIELD_ERROR_CLASS } from '@/components/forms/field-class.ts'

/** Số sao bằng radio thật: Tab vào nhóm, mũi tên đổi số sao. */
export function RatingInput({
  initial,
  error,
}: {
  initial?: number | undefined
  error?: string | undefined
}) {
  const id = useId()
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="text-sm font-medium">Số sao</legend>
      <div className="mt-1 flex flex-wrap gap-4">
        {[1, 2, 3, 4, 5].map((stars) => (
          <label key={stars} className="flex items-center gap-1">
            <input
              type="radio"
              name="rating"
              value={stars}
              className="accent-ink"
              defaultChecked={initial === stars}
              aria-invalid={error ? true : undefined}
            />
            {stars} sao
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className={FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </fieldset>
  )
}
