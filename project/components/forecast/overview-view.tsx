'use client'

import { useEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import {
  CATEGORIES,
  PROFILES,
  SKUS,
  categoryTotals,
  compact,
  currencyCompact,
  forecastSeries,
  kpis,
  skuSpark,
  skuUnits,
  type CategoryFilter,
  type Scenario,
} from '@/lib/forecast-data'
import { cn } from '@/lib/utils'
import { AnimatedNumber } from '@/components/md/animated-number'
import { Button } from '@/components/md/button'
import { FilterChip, LinearProgress } from '@/components/md/controls'
import { Icon } from '@/components/md/icon'
import { Ripple } from '@/components/md/ripple'
import { useSnackbar } from '@/components/md/snackbar'
import type { LiveForecast } from '@/lib/api'
import { ChartLegend, ForecastChart } from './forecast-chart'
import { ExecutiveInsightsCard } from './executive-insights'
import { Sparkline } from './sparkline'
import { Card, CardHeader, PageHeader, TrendBadge } from './surface'

type OverviewProps = {
  filter: CategoryFilter
  onFilter: (f: CategoryFilter) => void
  horizon: number
  scenario: Scenario
  live?: LiveForecast | null
  busy?: boolean
  onOpenProducts: () => void
}

export const HORIZON_OPTIONS = [
  { value: 4, label: '4W' },
  { value: 8, label: '8W' },
  { value: 12, label: '12W' },
]

export function OverviewView({ filter, onFilter, horizon, scenario, live, busy, onOpenProducts }: OverviewProps) {
  const snackbar = useSnackbar()
  const board = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!board.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-rise]',
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, stagger: 0.06, ease: 'power3.out' },
      )
    }, board)
    return () => ctx.revert()
  }, [live?.target, live?.domain, live?.kpis.expected])
  const mockSeries = useMemo(() => forecastSeries(filter, horizon, scenario), [filter, horizon, scenario])
  const series = useMemo(() => {
    if (!live) return mockSeries
    const showStockRoll = live.domain === 'Inventory' && live.inventory?.stock_available === true
    const history = live.history.slice(-16).map((p) => ({
      week: p.date.slice(5),
      actual: Math.round(p.value),
    }))
    const future = live.forecast.map((p) => ({
      week: p.date.slice(0, 6),
      forecast: Math.round(showStockRoll ? (p.expected_closing_stock ?? p.expected) : (p.scenario ?? p.expected)),
      range: showStockRoll
        ? [
            Math.round((p.expected_closing_stock ?? p.expected) + p.expected - p.upper),
            Math.round((p.expected_closing_stock ?? p.expected) + p.expected - p.lower),
          ] as [number, number]
        : [Math.round(p.lower), Math.round(p.upper)] as [number, number],
    }))
    return [...history, ...future]
  }, [live, mockSeries])
  const stats = useMemo(() => kpis(filter, horizon, scenario), [filter, horizon, scenario])
  const shownUnits = live?.kpis.expected ?? stats.units
  const shownRevenue = live?.domain === 'Revenue' ? live.kpis.expected : stats.revenue
  const shownAccuracy = live?.kpis.confidence ?? stats.accuracy
  const totals = useMemo(() => categoryTotals(horizon, scenario), [horizon, scenario])

  const movers = useMemo(
    () =>
      SKUS.filter((s) => filter === 'All' || s.category === filter)
        .sort((a, b) => b.yoy - a.yoy)
        .slice(0, 5),
    [filter],
  )

  const inventory = live?.inventory
  const kpiCards =
    live?.domain === 'Inventory'
      ? [
          {
            label: 'Projected demand',
            icon: 'trending_up',
            value: shownUnits,
            format: (n: number) => compact.format(n),
            footLabel: `${live.horizon_days}-day demand forecast`,
            tone: 'bg-primary-container text-on-primary-container',
          },
          {
            label: 'Current on-hand stock',
            icon: 'inventory_2',
            value: inventory?.stock_available ? Number(inventory.current_stock) : 'Not provided',
            format: (n: number) => compact.format(n),
            footLabel: 'Latest available stock',
            tone: 'bg-secondary-container text-on-secondary-container',
          },
          {
            label: 'Inbound scheduled receipts',
            icon: 'local_shipping',
            value: Number(inventory?.inbound_receipts ?? 0),
            format: (n: number) => compact.format(n),
            footLabel: 'Units in forecast horizon',
            tone: 'bg-tertiary-container text-on-tertiary-container',
          },
          {
            label: 'Est. stockout / reorder date',
            icon: 'event',
            value: String(inventory?.stockout_date ?? inventory?.reorder_date ?? 'No date in horizon'),
            format: (n: number) => compact.format(n),
            footLabel: inventory?.stockout_date ? 'Projected stockout' : 'Reorder threshold',
            tone: 'bg-warning-container text-on-warning-container',
          },
        ]
      : [
          {
            label: live?.domain === 'Revenue' ? 'Forecast revenue' : 'Forecast units',
            icon: live?.domain === 'Revenue' ? 'payments' : 'inventory_2',
            value: live?.domain === 'Revenue' ? shownRevenue : shownUnits,
            format: live?.domain === 'Revenue' ? (n: number) => currencyCompact.format(n) : (n: number) => compact.format(n),
            foot: <TrendBadge value={stats.yoy} />,
            footLabel: 'vs. last year',
            tone: 'bg-primary-container text-on-primary-container',
          },
          {
            label: live?.domain === 'Revenue' ? 'Average daily revenue' : 'Projected revenue',
            icon: 'payments',
            value: live?.domain === 'Revenue' ? live.kpis.average_daily : shownRevenue,
            format: (n: number) => currencyCompact.format(n),
            foot: <TrendBadge value={stats.yoy * 1.12} />,
            footLabel: 'vs. last year',
            tone: 'bg-secondary-container text-on-secondary-container',
          },
          {
            label: 'Forecast accuracy',
            icon: 'target',
            value: shownAccuracy,
            format: (n: number) => `${n.toFixed(1)}%`,
            foot: <LinearProgress value={stats.accuracy} tone="tertiary" className="w-24" />,
            footLabel: 'WMAPE, trailing 8 wks',
            tone: 'bg-tertiary-container text-on-tertiary-container',
          },
          {
            label: 'SKUs at stockout risk',
            icon: 'warning',
            value: stats.atRisk,
            format: (n: number) => Math.round(n).toString(),
            foot: (
              <button type="button" onClick={onOpenProducts} className="state-layer -ml-2 inline-flex h-7 items-center gap-1 rounded-full px-2 text-label-medium text-primary">
                Review
                <Icon name="arrow_forward" size={16} />
              </button>
            ),
            footLabel: 'under 3 wks of cover',
            tone: 'bg-warning-container text-on-warning-container',
          },
        ]

  return (
    <div ref={board}>
      <PageHeader
        eyebrow={live ? `${live.company} · ${live.domain} · ${live.target}` : 'Aura Fashion · TimesFM 3.0'}
        title={busy ? 'TimesFM is scoring demand' : 'Demand outlook'}
        description={
          live
            ? `${live.start} to ${live.end}. ${live.insights.headline}`
            : 'Weekly unit demand across stores and online, from POS, footfall, weather, and the promo calendar.'
        }
        actions={
          <>
            <Button
              variant="outlined"
              icon="download"
              onClick={() => snackbar('Forecast exported to Google Sheets', { label: 'Open', onClick: () => {} })}
            >
              Export
            </Button>
          </>
        }
      />

      <div className="md-enter no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" style={{ animationDelay: '60ms' }}>
        <FilterChip label="All categories" selected={filter === 'All'} onClick={() => onFilter('All')} />
        {CATEGORIES.map((c) => (
          <FilterChip key={c} label={c} icon={PROFILES[c].icon} selected={filter === c} onClick={() => onFilter(c)} />
        ))}
      </div>

      <div data-rise className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((k, i) => (
          <Card key={k.label} as="article" delay={100 + i * 50} className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <p className="text-title-small text-on-surface-variant">{k.label}</p>
              <span className={cn('flex size-10 items-center justify-center rounded-full', k.tone)}>
                <Icon name={k.icon} filled size={20} />
              </span>
            </div>
            <p className="text-display-small text-on-surface">
              {typeof k.value === 'number' ? <AnimatedNumber value={k.value} format={k.format} /> : k.value}
            </p>
            <div className="flex items-center gap-2">
              {'foot' in k && k.foot}
              {'footLabel' in k && <span className="text-body-small text-on-surface-variant">{k.footLabel}</span>}
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card delay={300} className="xl:col-span-2" aria-labelledby="forecast-title">
          <CardHeader
            id="forecast-title"
            title={
              live?.domain === 'Inventory'
                ? `${live.target} · Projected stock roll`
                : live?.domain === 'Revenue'
                  ? `${live.target} · Revenue forecast`
                  : live
                    ? `${live.target} · Sales forecast`
                    : filter === 'All'
                      ? 'Weekly demand, all categories'
                      : `Weekly demand, ${filter}`
            }
            subtitle={live ? `${live.horizon_days}-day TimesFM path with P10–P90 band` : `16 weeks of actuals and a ${horizon}-week forecast`}
            action={<ChartLegend />}
          />
          <ForecastChart
            data={series}
            unitLabel={live?.domain === 'Revenue' ? '$ revenue' : live?.domain === 'Inventory' ? 'on-hand units' : 'units'}
            historyLabel={live?.domain === 'Inventory' && inventory?.stock_available ? 'Historical on-hand' : 'Actual sales'}
          />
        </Card>

        <ExecutiveInsightsCard insights={live?.insights} loading={busy} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
        <Card delay={400} className="xl:col-span-3" aria-labelledby="mix-title">
          <CardHeader id="mix-title" title="Category mix" subtitle={`Share of forecast units, next ${horizon} weeks`} />
          <ul className="flex flex-col gap-1">
            {totals.map((row) => (
              <li key={row.category}>
                <button
                  type="button"
                  onClick={() => onFilter(row.category)}
                  aria-pressed={filter === row.category}
                  className={cn(
                    'state-layer grid w-full grid-cols-[40px_1fr_auto] items-center gap-4 rounded-2xl px-3 py-3 text-left transition-colors duration-300 ease-emphasized',
                    filter === row.category && 'bg-secondary-container/60',
                  )}
                >
                  <span className="flex size-10 items-center justify-center rounded-full bg-surface-container-highest text-on-surface-variant">
                    <Icon name={PROFILES[row.category].icon} size={20} />
                  </span>
                  <span className="flex min-w-0 flex-col gap-2">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-title-small text-on-surface">{row.category}</span>
                      <span className="text-body-small tabular-nums text-on-surface-variant">
                        {compact.format(row.units)} units · {(row.share * 100).toFixed(1)}%
                      </span>
                    </span>
                    <LinearProgress value={row.share * 100 * 3.2} />
                  </span>
                  <TrendBadge value={row.yoy} className="w-[76px] justify-center" />
                  <Ripple />
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card delay={450} className="xl:col-span-2" aria-labelledby="movers-title">
          <CardHeader
            id="movers-title"
            title="Top movers"
            subtitle="Fastest-growing styles vs. last year"
            action={
              <Button variant="text" onClick={onOpenProducts}>
                View all
              </Button>
            }
          />
          <ol className="flex flex-col">
            {movers.map((sku, i) => (
              <li key={sku.id} className="flex items-center gap-4 border-b border-outline-variant/60 py-3 last:border-0">
                <span className="w-4 text-label-large tabular-nums text-on-surface-variant">{i + 1}</span>
                <span className="size-9 shrink-0 rounded-full ring-1 ring-outline-variant" style={{ backgroundColor: sku.swatch }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-title-small text-on-surface">{sku.name}</span>
                  <span className="block text-body-small text-on-surface-variant">
                    {compact.format(skuUnits(sku, scenario))} units · {sku.colorway}
                  </span>
                </span>
                <Sparkline data={skuSpark(sku, scenario)} className="hidden w-16 sm:block" />
                <TrendBadge value={sku.yoy} />
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  )
}

