import { Link, type LinkProps } from 'react-router'
import { buttonClass, type ButtonLook } from '@/components/actions/button-class.ts'

/** Liên kết trông như nút: chuyển trang thì dùng liên kết thật, để mở được tab mới. */
export function ButtonLink({ variant, size, className, ...link }: LinkProps & ButtonLook) {
  return <Link className={buttonClass({ variant, size, className })} {...link} />
}
