'use client'

import { cn } from '@/lib/utils'
import { Icon } from '@/components/md/icon'
import { Ripple } from '@/components/md/ripple'

export type View = 'overview' | 'products' | 'scenarios' | 'regions'

export const NAV_ITEMS: { view: View; label: string; icon: string }[] = [
  { view: 'overview', label: 'Overview', icon: 'space_dashboard' },
  { view: 'products', label: 'Products', icon: 'apparel' },
  { view: 'scenarios', label: 'Scenarios', icon: 'tune' },
  { view: 'regions', label: 'Regions', icon: 'storefront' },
]

type NavProps = {
  view: View
  onNavigate: (view: View) => void
  badges?: Partial<Record<View, number>>
}

function NavIndicator({ active, icon, badge }: { active: boolean; icon: string; badge?: number }) {
  return (
    <span className="relative flex h-8 w-14 items-center justify-center">
      <span
        className={cn(
          'absolute inset-0 rounded-full bg-secondary-container transition-[transform,opacity] duration-300 ease-emphasized',
          active ? 'scale-x-100 opacity-100' : 'scale-x-[0.32] opacity-0',
        )}
      />
      <span
        className={cn(
          'absolute inset-0 rounded-full bg-on-surface opacity-0 transition-opacity duration-150 group-hover:opacity-[0.08]',
          active && 'bg-on-secondary-container',
        )}
      />
      <Icon
        name={icon}
        filled={active}
        className={cn('relative', active ? 'text-on-secondary-container' : 'text-on-surface-variant')}
      />
      {badge ? (
        <span className="absolute left-8 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[11px] font-medium leading-none text-[var(--md-surface-container-lowest)]">
          {badge}
        </span>
      ) : null}
      <Ripple className="rounded-full" />
    </span>
  )
}

export function NavigationRail({ view, onNavigate, badges, onFab }: NavProps & { onFab: () => void }) {
  return (
    <nav aria-label="Primary" className="hidden w-[88px] shrink-0 flex-col items-center gap-10 pt-3 md:flex">
      <button
        type="button"
        onClick={onFab}
        aria-label="Run new forecast"
        title="Run new forecast"
        className="state-layer flex size-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container shadow-elevation-1 transition-[border-radius,box-shadow] duration-300 ease-emphasized hover:shadow-elevation-2 active:rounded-[28px]"
      >
        <Icon name="auto_graph" />
        <Ripple />
      </button>
      <ul className="flex flex-col gap-3">
        {NAV_ITEMS.map((item) => {
          const active = item.view === view
          return (
            <li key={item.view}>
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onNavigate(item.view)}
                className="group flex w-20 flex-col items-center gap-1 rounded-2xl pb-1 focus-visible:outline-offset-0"
              >
                <NavIndicator active={active} icon={item.icon} badge={badges?.[item.view]} />
                <span
                  className={cn(
                    'text-label-medium transition-colors',
                    active ? 'font-semibold text-on-surface' : 'text-on-surface-variant',
                  )}
                >
                  {item.label}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function NavigationBar({ view, onNavigate, badges }: NavProps) {
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex h-20 items-start justify-around bg-surface-container pt-3 md:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const active = item.view === view
        return (
          <button
            key={item.view}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onNavigate(item.view)}
            className="group flex flex-1 flex-col items-center gap-1"
          >
            <NavIndicator active={active} icon={item.icon} badge={badges?.[item.view]} />
            <span className={cn('text-label-medium', active ? 'font-semibold text-on-surface' : 'text-on-surface-variant')}>
              {item.label}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
