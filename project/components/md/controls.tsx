'use client'

import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { Icon } from './icon'
import { Ripple } from './ripple'

export function FilterChip({
  label,
  selected,
  icon,
  onClick,
}: {
  label: string
  selected: boolean
  icon?: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'state-layer inline-flex h-8 shrink-0 items-center gap-2 rounded-lg border pr-4 text-label-large transition-[background-color,border-color,padding,color] duration-300 ease-emphasized',
        selected
          ? 'border-transparent bg-secondary-container pl-2 text-on-secondary-container'
          : 'border-outline-variant pl-4 text-on-surface-variant',
        !selected && icon && 'pl-2',
      )}
    >
      <span
        className={cn(
          'flex overflow-hidden transition-[width,opacity] duration-300 ease-emphasized',
          selected || icon ? 'w-[18px] opacity-100' : 'w-0 opacity-0',
        )}
      >
        <Icon name={selected ? 'check' : (icon ?? 'check')} size={18} />
      </span>
      {label}
      <Ripple />
    </button>
  )
}

export function SegmentedButton<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex h-10 overflow-hidden rounded-full border border-outline">
      {options.map((option, i) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'state-layer flex min-w-16 items-center justify-center gap-1.5 px-3 text-label-large transition-colors duration-300 ease-emphasized',
              i > 0 && 'border-l border-outline',
              active ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface',
            )}
          >
            <span
              className={cn(
                'flex overflow-hidden transition-[width,opacity] duration-300 ease-emphasized',
                active ? 'w-[18px] opacity-100' : 'w-0 opacity-0',
              )}
            >
              <Icon name="check" size={18} />
            </span>
            {option.label}
            <Ripple />
          </button>
        )
      })}
    </div>
  )
}

export function Switch({
  checked,
  onChange,
  label,
  icons = true,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  icons?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'group relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full border-2 transition-colors duration-300 ease-emphasized',
        checked ? 'border-primary bg-primary' : 'border-outline bg-surface-container-highest',
      )}
    >
      <span
        className={cn(
          'absolute flex items-center justify-center rounded-full transition-all duration-300 ease-emphasized',
          'before:absolute before:-inset-2 before:rounded-full before:bg-current before:opacity-0 before:transition-opacity group-hover:before:opacity-[0.08]',
          checked
            ? 'left-[22px] size-6 bg-on-primary text-primary group-active:left-[20px] group-active:size-7'
            : 'left-[6px] size-4 bg-outline text-surface-container-highest group-active:left-[2px] group-active:size-7',
        )}
      >
        {icons && (
          <Icon
            name={checked ? 'check' : 'close'}
            size={16}
            className={cn('transition-opacity duration-200', checked ? 'opacity-100' : 'opacity-0')}
          />
        )}
      </span>
    </button>
  )
}

export function Slider({
  id,
  value,
  min,
  max,
  step = 1,
  onChange,
  gapColor = 'var(--md-surface-container)',
}: {
  id: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  gapColor?: string
}) {
  const percent = ((value - min) / (max - min)) * 100
  return (
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="md-slider"
      style={{ '--p': `${percent}%`, '--gap-color': gapColor } as CSSProperties}
    />
  )
}

export function LinearProgress({ value, className, tone = 'primary' }: { value: number; className?: string; tone?: 'primary' | 'tertiary' | 'warning' | 'error' }) {
  const toneClass = {
    primary: 'bg-primary',
    tertiary: 'bg-tertiary',
    warning: 'bg-warning',
    error: 'bg-error',
  }[tone]
  const trackClass = {
    primary: 'bg-primary-container',
    tertiary: 'bg-tertiary-container',
    warning: 'bg-warning-container',
    error: 'bg-error-container',
  }[tone]
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('flex h-1 w-full items-center gap-1', className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-[width] duration-700 ease-emphasized', toneClass)} style={{ width: `${pct}%` }} />
      <div className={cn('relative h-full flex-1 rounded-full', trackClass)}>
        <span className={cn('absolute right-0 top-1/2 size-1 -translate-y-1/2 rounded-full', toneClass)} />
      </div>
    </div>
  )
}

export function IndeterminateProgress({ active }: { active: boolean }) {
  return (
    <div
      aria-hidden={!active}
      className={cn(
        'pointer-events-none relative h-1 w-full overflow-hidden bg-primary-container transition-opacity duration-300',
        active ? 'opacity-100' : 'opacity-0',
      )}
    >
      <span className="absolute inset-y-0 rounded-full bg-primary [animation:md-indeterminate_1.6s_cubic-bezier(0.65,0.815,0.735,0.395)_infinite]" />
    </div>
  )
}

export function CircularProgress({ value, size = 44 }: { value: number; size?: number }) {
  const stroke = 4
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const gap = 10
  const progress = (value / 100) * c
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        stroke="var(--md-secondary-container)"
        strokeDasharray={`${Math.max(0, c - progress - gap)} ${c}`}
        strokeDashoffset={-(progress + gap / 2)}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        stroke="var(--md-primary)"
        strokeDasharray={`${Math.max(0, progress - gap / 2)} ${c}`}
        className="transition-[stroke-dasharray] duration-700 ease-emphasized"
      />
    </svg>
  )
}
