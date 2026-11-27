import { cn } from '@/lib/utils'

export function Sparkline({
  data,
  className,
  height = 32,
}: {
  data: { i: number; value: number }[]
  className?: string
  height?: number
}) {
  const width = 100
  const values = data.map((d) => d.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = data.map((d, idx) => {
    const x = (idx / (data.length - 1)) * width
    const y = height - 3 - ((d.value - min) / span) * (height - 6)
    return [x, y] as const
  })
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const split = Math.floor(data.length * (8 / 12))
  const history = pts.slice(0, split + 1).map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={cn('h-8 overflow-visible', className)} aria-hidden="true">
      <path d={area} fill="var(--md-primary)" opacity={0.1} />
      <path d={line} fill="none" stroke="var(--md-primary)" strokeWidth={2} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      <path d={history} fill="none" stroke="var(--md-primary)" strokeWidth={2} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
