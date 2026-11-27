'use client'

import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Icon } from './icon'
import { Ripple } from './ripple'

type Variant = 'filled' | 'tonal' | 'outlined' | 'text' | 'elevated'

const variants: Record<Variant, string> = {
  filled: 'bg-primary text-on-primary hover:shadow-elevation-1',
  tonal: 'bg-secondary-container text-on-secondary-container hover:shadow-elevation-1',
  outlined: 'border border-outline-variant text-on-surface-variant',
  text: 'text-primary px-3',
  elevated: 'bg-surface-container-low text-primary shadow-elevation-1 hover:shadow-elevation-2',
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  icon?: string
  children: ReactNode
}

export function Button({ variant = 'filled', icon, className, children, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'state-layer inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full px-6 text-label-large transition-[box-shadow,border-radius,background-color] duration-200 ease-emphasized active:rounded-xl disabled:pointer-events-none disabled:opacity-40',
        icon && variant !== 'text' && 'pl-4',
        variants[variant],
        className,
      )}
      {...props}
    >
      {icon && <Icon name={icon} size={18} />}
      <span>{children}</span>
      <Ripple />
    </button>
  )
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: string
  label: string
  variant?: 'standard' | 'tonal' | 'filled' | 'outlined'
  selected?: boolean
  size?: 'sm' | 'md'
}

export function IconButton({
  icon,
  label,
  variant = 'standard',
  selected,
  size = 'md',
  className,
  type = 'button',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={selected}
      className={cn(
        'state-layer inline-flex shrink-0 items-center justify-center rounded-full transition-[border-radius,background-color,color] duration-200 ease-emphasized active:rounded-xl',
        size === 'md' ? 'size-10' : 'size-8',
        variant === 'standard' && (selected ? 'text-primary' : 'text-on-surface-variant'),
        variant === 'tonal' && 'bg-secondary-container text-on-secondary-container',
        variant === 'filled' && 'bg-primary text-on-primary',
        variant === 'outlined' && 'border border-outline-variant text-on-surface-variant',
        className,
      )}
      {...props}
    >
      <Icon name={icon} filled={selected} size={size === 'md' ? 24 : 20} />
      <Ripple />
    </button>
  )
}
