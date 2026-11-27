import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Icon } from '@/components/md/icon'

export function Card({
  children,
  className,
  delay = 0,
  as: Tag = 'section',
  ...props
}: {
  children: ReactNode
  className?: string
  delay?: number
  as?: 'section' | 'div' | 'article'
  'aria-labelledby'?: string
}) {
  return (
    <Tag
      className={cn('md-enter rounded-3xl bg-surface-container p-5 md:p-6', className)}
      style={{ animationDelay: `${delay}ms` } as CSSProperties}
      {...props}
    >
      {children}
    </Tag>
  )
}

export function CardHeader({
  id,
  title,
  subtitle,
  action,
}: {
  id?: string
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 id={id} className="text-title-large text-on-surface">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-body-medium text-on-surface-variant">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function TrendBadge({ value, className }: { value: number; className?: string }) {
  const up = value >= 0
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-0.5 rounded-full px-2 text-label-medium tabular-nums',
        up ? 'bg-tertiary-container text-on-tertiary-container' : 'bg-error-container text-on-error-container',
        className,
      )}
    >
      <Icon name={up ? 'trending_up' : 'trending_down'} size={16} />
      {up ? '+' : ''}
      {value.toFixed(1)}%
    </span>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <div className="md-enter mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-2xl">
        <p className="text-label-large text-primary">{eyebrow}</p>
        <h1 className="mt-1 text-balance text-headline-medium text-on-surface md:text-display-small">{title}</h1>
        <p className="mt-2 text-pretty text-body-large text-on-surface-variant">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
