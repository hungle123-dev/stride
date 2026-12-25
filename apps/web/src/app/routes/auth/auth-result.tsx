import { useEffect, useRef } from 'react'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Icon } from '@/components/display/icon.tsx'

interface Props {
  title: string
  description: string
  to: string
  action: string
  invalid?: boolean
}

export function AuthResult({ title, description, to, action, invalid = false }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
  }, [title])
  return (
    <section className="mx-auto max-w-117 space-y-5 py-10 lg:py-20">
      <title>{`${title} | Stride`}</title>
      {!invalid && (
        <span className="grid size-12 place-items-center rounded-full bg-success text-white">
          <Icon name="check" />
        </span>
      )}
      <div role={invalid ? 'alert' : 'status'} className="space-y-3">
        <h1
          tabIndex={-1}
          ref={heading}
          className="text-3xl font-semibold tracking-tight outline-none"
        >
          {title}
        </h1>
        <p className="text-neutral-600">{description}</p>
      </div>
      <ButtonLink size="block" to={to}>
        {action}
      </ButtonLink>
    </section>
  )
}
