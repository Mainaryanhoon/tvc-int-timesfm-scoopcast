'use client'

import { cn } from '@/lib/utils'
import { IconButton } from '@/components/md/button'
import { Icon } from '@/components/md/icon'
import { IndeterminateProgress } from '@/components/md/controls'

type TopAppBarProps = {
  query: string
  onQuery: (q: string) => void
  dark: boolean
  onToggleDark: () => void
  refreshing: boolean
  onRefresh: () => void
  scrolled: boolean
}

export function TopAppBar({ query, onQuery, dark, onToggleDark, refreshing, onRefresh, scrolled }: TopAppBarProps) {
  return (
    <header
      className={cn(
        'relative z-30 shrink-0 transition-colors duration-300 ease-emphasized',
        scrolled ? 'bg-surface-container md:bg-surface' : 'bg-surface',
      )}
    >
      <div className="flex h-16 items-center gap-2 px-3 md:gap-4 md:pl-6 md:pr-4">
        <div className="flex shrink-0 items-center gap-3 md:w-[232px]">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-on-primary">
            <Icon name="checkroom" filled size={22} />
          </span>
          <div className="hidden leading-tight sm:block">
            <p className="text-title-large text-on-surface">
              ScoopCast <span className="text-on-surface-variant">Aura</span>
            </p>
          </div>
        </div>

        <form role="search" onSubmit={(e) => e.preventDefault()} className="min-w-0 flex-1 md:max-w-[720px]">
          <label className="group flex h-12 items-center gap-3 rounded-full bg-surface-container-high px-4 transition-[background-color,box-shadow] duration-200 ease-emphasized focus-within:bg-surface-container-lowest focus-within:shadow-elevation-2 hover:bg-surface-container-highest focus-within:hover:bg-surface-container-lowest">
            <Icon name="search" className="text-on-surface-variant" />
            <span className="sr-only">Search products</span>
            <input
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Search SKUs, styles, colorways"
              className="min-w-0 flex-1 bg-transparent text-body-large text-on-surface outline-none placeholder:text-on-surface-variant [&::-webkit-search-cancel-button]:hidden"
            />
            {query && <IconButton icon="close" label="Clear search" size="sm" onClick={() => onQuery('')} />}
          </label>
        </form>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <IconButton icon="refresh" label="Refresh forecast" onClick={onRefresh} disabled={refreshing} className="hidden sm:inline-flex" />
          <IconButton icon={dark ? 'light_mode' : 'dark_mode'} label={dark ? 'Use light theme' : 'Use dark theme'} onClick={onToggleDark} />
          <IconButton icon="help" label="Help" className="hidden lg:inline-flex" />
          <IconButton icon="apps" label="Apps" className="hidden lg:inline-flex" />
          <button
            type="button"
            aria-label="Account: Maya Rodriguez"
            className="ml-1 flex size-9 items-center justify-center rounded-full bg-tertiary-container text-label-large text-on-tertiary-container ring-offset-2 ring-offset-surface transition-shadow hover:ring-2 hover:ring-outline-variant"
          >
            MR
          </button>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0">
        <IndeterminateProgress active={refreshing} />
      </div>
    </header>
  )
}
