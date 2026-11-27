'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CATEGORIES,
  PROFILES,
  SKUS,
  currency,
  integer,
  skuCover,
  skuSpark,
  skuStatus,
  skuUnits,
  type CategoryFilter,
  type Scenario,
  type Sku,
  type SkuStatus,
} from '@/lib/forecast-data'
import { cn } from '@/lib/utils'
import { Button, IconButton } from '@/components/md/button'
import { CircularProgress, FilterChip, LinearProgress } from '@/components/md/controls'
import { Icon } from '@/components/md/icon'
import { Ripple } from '@/components/md/ripple'
import { useSnackbar } from '@/components/md/snackbar'
import { Sparkline } from './sparkline'
import { Card, PageHeader, TrendBadge } from './surface'

const STATUS_STYLE: Record<SkuStatus, { className: string; icon: string }> = {
  Reorder: { className: 'bg-error-container text-on-error-container', icon: 'production_quantity_limits' },
  Healthy: { className: 'bg-tertiary-container text-on-tertiary-container', icon: 'check_circle' },
  Overstock: { className: 'bg-warning-container text-on-warning-container', icon: 'inventory' },
}

function StatusChip({ status }: { status: SkuStatus }) {
  const style = STATUS_STYLE[status]
  return (
    <span className={cn('inline-flex h-7 items-center gap-1.5 rounded-lg pl-2 pr-3 text-label-medium', style.className)}>
      <Icon name={style.icon} size={16} filled />
      {status}
    </span>
  )
}

type ProductsProps = {
  query: string
  filter: CategoryFilter
  onFilter: (f: CategoryFilter) => void
  scenario: Scenario
}

export function ProductsView({ query, filter, onFilter, scenario }: ProductsProps) {
  const [status, setStatus] = useState<SkuStatus | 'All'>('All')
  const [selected, setSelected] = useState<Sku | null>(null)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return SKUS.filter((s) => filter === 'All' || s.category === filter)
      .filter((s) => status === 'All' || skuStatus(s, scenario) === status)
      .filter((s) => !q || `${s.name} ${s.id} ${s.colorway} ${s.category}`.toLowerCase().includes(q))
  }, [query, filter, status, scenario])

  return (
    <>
      <PageHeader
        eyebrow={`${SKUS.length} active styles`}
        title="Product forecasts"
        description="Four-week unit forecasts, weeks of cover, and model confidence for every active style. Select a style to see its replenishment plan."
      />

      <div className="md-enter mb-3 flex flex-wrap gap-2" style={{ animationDelay: '60ms' }}>
        <FilterChip label="All categories" selected={filter === 'All'} onClick={() => onFilter('All')} />
        {CATEGORIES.map((c) => (
          <FilterChip key={c} label={c} icon={PROFILES[c].icon} selected={filter === c} onClick={() => onFilter(c)} />
        ))}
      </div>
      <div className="md-enter mb-6 flex flex-wrap gap-2" style={{ animationDelay: '100ms' }}>
        {(['All', 'Reorder', 'Healthy', 'Overstock'] as const).map((s) => (
          <FilterChip key={s} label={s === 'All' ? 'Any status' : s} selected={status === s} onClick={() => setStatus(s)} />
        ))}
      </div>

      <Card delay={140} className="p-0 md:p-0">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-surface-container-highest text-on-surface-variant">
              <Icon name="search_off" size={32} />
            </span>
            <p className="text-title-medium text-on-surface">No styles match</p>
            <p className="max-w-sm text-body-medium text-on-surface-variant">Try a different search or clear some filters.</p>
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(240px,2fr)_1fr_1fr_90px_96px_1.2fr_64px_120px] items-center gap-4 border-b border-outline-variant px-6 py-4 text-label-large text-on-surface-variant lg:grid">
              <span>Style</span>
              <span>Category</span>
              <span className="text-right">Forecast · 4W</span>
              <span className="text-center">Trend</span>
              <span>vs. LY</span>
              <span>Weeks of cover</span>
              <span className="text-center">Conf.</span>
              <span>Status</span>
            </div>
            <ul>
              {rows.map((sku, i) => (
                <ProductRow key={sku.id} sku={sku} scenario={scenario} index={i} onSelect={() => setSelected(sku)} />
              ))}
            </ul>
          </>
        )}
      </Card>

      <ProductDialog sku={selected} scenario={scenario} onClose={() => setSelected(null)} />
    </>
  )
}

function ProductRow({ sku, scenario, index, onSelect }: { sku: Sku; scenario: Scenario; index: number; onSelect: () => void }) {
  const cover = skuCover(sku, scenario)
  const status = skuStatus(sku, scenario)
  return (
    <li className="md-enter border-b border-outline-variant/60 last:border-0" style={{ animationDelay: `${180 + index * 30}ms` }}>
      <button
        type="button"
        onClick={onSelect}
        className="state-layer grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-4 py-3 text-left md:px-6 lg:grid-cols-[minmax(240px,2fr)_1fr_1fr_90px_96px_1.2fr_64px_120px]"
      >
        <span className="flex min-w-0 items-center gap-4">
          <span className="size-10 shrink-0 rounded-xl ring-1 ring-outline-variant" style={{ backgroundColor: sku.swatch }} />
          <span className="min-w-0">
            <span className="block truncate text-title-small text-on-surface">{sku.name}</span>
            <span className="block font-mono text-body-small text-on-surface-variant">
              {sku.id} · {sku.colorway}
            </span>
          </span>
        </span>
        <span className="hidden text-body-medium text-on-surface-variant lg:block">{sku.category}</span>
        <span className="text-right text-title-small tabular-nums text-on-surface lg:text-body-large">
          {integer.format(skuUnits(sku, scenario))}
          <span className="block text-body-small text-on-surface-variant lg:hidden">units · 4W</span>
        </span>
        <Sparkline data={skuSpark(sku, scenario)} className="hidden w-full lg:block" />
        <span className="hidden lg:block">
          <TrendBadge value={sku.yoy} />
        </span>
        <span className="col-span-2 flex items-center gap-3 lg:col-span-1">
          <LinearProgress
            value={(cover / 14) * 100}
            tone={status === 'Reorder' ? 'error' : status === 'Overstock' ? 'warning' : 'primary'}
            className="flex-1"
          />
          <span className="w-12 text-right text-body-medium tabular-nums text-on-surface">{cover.toFixed(1)}w</span>
        </span>
        <span className="relative hidden items-center justify-center lg:flex">
          <CircularProgress value={sku.confidence} size={40} />
          <span className="absolute text-label-small tabular-nums text-on-surface">{sku.confidence}</span>
        </span>
        <span className="col-span-2 lg:col-span-1">
          <StatusChip status={status} />
        </span>
        <Ripple />
      </button>
    </li>
  )
}

function ProductDialog({ sku, scenario, onClose }: { sku: Sku | null; scenario: Scenario; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const snackbar = useSnackbar()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (sku && !dialog.open) dialog.showModal()
    if (!sku && dialog.open) dialog.close()
  }, [sku])

  const units = sku ? skuUnits(sku, scenario) : 0
  const cover = sku ? skuCover(sku, scenario) : 0
  const status = sku ? skuStatus(sku, scenario) : 'Healthy'
  const suggested = Math.max(0, Math.round(units * (6 - cover) / 4 / 50) * 50)

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      aria-labelledby="sku-dialog-title"
      className="md-dialog m-auto w-[min(560px,calc(100vw-32px))] rounded-[28px] bg-surface-container-high p-0 text-on-surface shadow-elevation-3 backdrop:bg-transparent"
    >
      {sku && (
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-start gap-4">
            <span className="size-14 shrink-0 rounded-2xl ring-1 ring-outline-variant" style={{ backgroundColor: sku.swatch }} />
            <div className="min-w-0 flex-1">
              <h2 id="sku-dialog-title" className="text-headline-small">
                {sku.name}
              </h2>
              <p className="font-mono text-body-small text-on-surface-variant">
                {sku.id} · {sku.colorway} · {currency.format(sku.price)}
              </p>
            </div>
            <IconButton icon="close" label="Close" onClick={onClose} />
          </div>

          <div className="rounded-2xl bg-surface-container-lowest p-4">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-label-large text-on-surface-variant">Weekly units · 8 wks actual + 4 wks forecast</p>
              <TrendBadge value={sku.yoy} />
            </div>
            <Sparkline data={skuSpark(sku, scenario)} className="h-24 w-full" height={96} />
          </div>

          <dl className="grid grid-cols-3 gap-3">
            {[
              { label: 'Forecast · 4W', value: integer.format(units) },
              { label: 'Weeks of cover', value: `${cover.toFixed(1)}` },
              { label: 'Confidence', value: `${sku.confidence}%` },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-surface-container p-3">
                <dt className="text-label-medium text-on-surface-variant">{s.label}</dt>
                <dd className="mt-1 text-title-large tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>

          <div className={cn('flex items-start gap-3 rounded-2xl p-4', STATUS_STYLE[status].className)}>
            <Icon name={STATUS_STYLE[status].icon} filled />
            <p className="text-body-medium">
              {status === 'Reorder' &&
                `Projected to sell out in ${cover.toFixed(1)} weeks. Suggested purchase order: ${integer.format(suggested)} units to reach 6 weeks of cover.`}
              {status === 'Healthy' && 'Inventory is on track for the forecast horizon. No action needed this week.'}
              {status === 'Overstock' &&
                `${cover.toFixed(1)} weeks of cover exceeds the 10-week target. Consider a markdown or a transfer to higher-velocity regions.`}
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="text" onClick={onClose}>
              Close
            </Button>
            {status === 'Reorder' ? (
              <Button
                icon="add_shopping_cart"
                onClick={() => {
                  onClose()
                  snackbar(`Purchase order drafted: ${integer.format(suggested)} × ${sku.name}`, { label: 'Undo', onClick: () => {} })
                }}
              >
                Draft PO
              </Button>
            ) : status === 'Overstock' ? (
              <Button
                icon="sell"
                onClick={() => {
                  onClose()
                  snackbar(`Markdown proposal sent for ${sku.name}`)
                }}
              >
                Propose markdown
              </Button>
            ) : (
              <Button
                icon="notifications"
                onClick={() => {
                  onClose()
                  snackbar(`You'll be alerted if ${sku.name} drops below 3 weeks of cover`)
                }}
              >
                Set alert
              </Button>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}
