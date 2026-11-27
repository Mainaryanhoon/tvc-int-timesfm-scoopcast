import { cn } from '@/lib/utils'

type IconProps = {
  name: string
  filled?: boolean
  size?: number
  weight?: number
  className?: string
}

export function Icon({ name, filled = false, size = 24, weight = 400, className }: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={cn('material-symbols-rounded inline-flex shrink-0 select-none items-center justify-center overflow-hidden', className)}
      style={{
        fontSize: size,
        width: size,
        height: size,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${weight}, 'GRAD' 0, 'opsz' ${Math.min(48, Math.max(20, size))}`,
      }}
    >
      {name}
    </span>
  )
}
