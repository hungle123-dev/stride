const pad = (value: number) => String(value).padStart(2, '0')

/** `1 ngày 02:03:04`; hết giờ thì `00:00:00`. */
export function countdown(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000))
  const days = Math.floor(seconds / 86_400)
  const clock = [seconds / 3600, seconds / 60, seconds]
    .map((value, index) => pad(Math.floor(value) % (index === 0 ? 24 : 60)))
    .join(':')
  return days > 0 ? `${days} ngày ${clock}` : clock
}
