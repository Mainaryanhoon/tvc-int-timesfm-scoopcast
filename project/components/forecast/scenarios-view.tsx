'use client'

import { useMemo } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  BASELINE_SCENARIO,
  CATEGORIES,
  categoryTotals,
  compact,
  compareSeries,
  currencyCompact,
  integer,
  kpis,
  type CategoryFilter,
  type Scenario,
} from '@/lib/forecast-data'
import { cn } from '@/lib/utils'
import { AnimatedNumber } from '@/components/md/animated-number'
import { Button } from '@/components/md/button'
import { Slider, Switch } from '@/components/md/controls'
import { Icon } from '@/components/md/icon'
import { useSnackbar } from '@/components/md/snackbar'
import type { LiveForecast } from '@/lib/api'
import { ExecutiveInsightsCard } from './executive-insights'
import { Card, CardHeader, PageHeader } from './surface'

type ScenariosProps = {
  scenario: Scenario
  onScenario: (s: Scenario) => void
  horizon: number
  filter: CategoryFilter
  live?: LiveForecast | null
  busy?: boolean
  onApply?: (intensity: number) => void
}

const LEVERS = [
  { key: 'promo', label: 'Promotion depth', icon: 'percent', min: 0, max: 40, step: 5, unit: '%', hint: 'Average sitewide discount' },
  { key: 'price', label: 'Full-price change', icon: 'sell', min: -20, max: 20, step: 1, unit: '%', hint: 'Ticket price vs. current' },
  { key: 'temp', label: 'Temperature anomaly', icon: 'device_thermostat', min: -5, max: 5, step: 0.5, unit: '°C', hint: 'vs. 10-year seasonal norm' },
] as const

function signed(n: number, unit: string) {
  return `${n > 0 ? '+' : ''}${n}${unit}`
}

export function ScenariosView({ scenario, onScenario, horizon, filter, live, busy, onApply }: ScenariosProps) {
  const snackbar = useSnackbar()
  const series = useMemo(() => compareSeries(filter, horizon, scenario), [filter, horizon, scenario])
  const base = useMemo(() => kpis(filter, horizon, BASELINE_SCENARIO), [filter, horizon])
  const next = useMemo(() => kpis(filter, horizon, scenario), [filter, horizon, scenario])
  const baseTotals = useMemo(() => categoryTotals(horizon, BASELINE_SCENARIO), [horizon])
  const nextTotals = useMemo(() => categoryTotals(horizon, scenario), [horizon, scenario])
  const changed = JSON.stringify(scenario) !== JSON.stringify(BASELINE_SCENARIO)

  const unitDelta = (next.units / base.units - 1) * 100
  const revenueDelta = (next.revenue / base.revenue - 1) * 100

  return (
    <>
      <PageHeader
        eyebrow="What-if planning"
        title="Scenario studio"
        description="Adjust pricing, promotions, and weather to see how demand and revenue respond. Changes flow through to every view."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="filled" disabled={busy} onClick={() => onApply?.(1 + scenario.promo / 40)}>
              {busy ? 'Scoring…' : 'Run what-if in TimesFM'}
            </Button>
          </div>
        }
      />

      <div className="mb-4">
        <ExecutiveInsightsCard insights={live?.insights} loading={busy} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[400px_1fr]">
        <Card delay={80} aria-labelledby="levers-title" className="flex flex-col">
          <CardHeader id="levers-title" title="Levers" subtitle="Baseline: 10% promo, current prices, normal weather" />
          <div className="flex flex-col gap-6">
            {LEVERS.map((lever) => {
              const value = scenario[lever.key]
              return (
                <div key={lever.key}>
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-full bg-surface-container-highest text-on-surface-variant">
                      <Icon name={lever.icon} size={20} />
                    </span>
                    <div className="flex-1">
                      <label htmlFor={`lever-${lever.key}`} className="block text-title-small text-on-surface">
                        {lever.label}
                      </label>
                      <p className="text-body-small text-on-surface-variant">{lever.hint}</p>
                    </div>
                    <output
                      htmlFor={`lever-${lever.key}`}
                      className="min-w-14 rounded-full bg-inverse-surface px-3 py-1.5 text-center text-label-large tabular-nums text-inverse-on-surface"
                    >
                      {lever.key === 'promo' ? `${value}${lever.unit}` : signed(value, lever.unit)}
                    </output>
                  </div>
                  <div className="mt-2 px-1">
                    <Slider
                      id={`lever-${lever.key}`}
                      value={value}
                      min={lever.min}
                      max={lever.max}
                      step={lever.step}
                      onChange={(v) => onScenario({ ...scenario, [lever.key]: v })}
                    />
                    <div className="flex justify-between text-label-small text-on-surface-variant">
                      <span>{signed(lever.min, lever.unit)}</span>
                      <span>{signed(lever.max, lever.unit)}</span>
                    </div>
                  </div>
                </div>
              )
            })}

            <div className="flex items-center gap-3 rounded-2xl bg-surface-container-high p-4">
              <Icon name="celebration" className="text-on-surface-variant" />
              <div className="flex-1">
                <p className="text-title-small text-on-surface">Holiday calendar</p>
                <p className="text-body-small text-on-surface-variant">Black Friday, Cyber Week, and gifting peaks</p>
              </div>
              <Switch label="Holiday calendar" checked={scenario.holiday} onChange={(holiday) => onScenario({ ...scenario, holiday })} />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-outline-variant pt-4">
            <Button variant="text" onClick={() => onScenario(BASELINE_SCENARIO)} disabled={!changed}>
              Reset
            </Button>
            <Button
              icon="bookmark_add"
              disabled={!changed}
              onClick={() =>
                snackbar('Scenario saved as “Holiday plan B”', {
                  label: 'Share',
                  onClick: () => {},
                })
              }
            >
              Save scenario
            </Button>
          </div>
        </Card>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <DeltaCard delay={120} label="Forecast units" value={next.units} format={(n) => compact.format(n)} delta={unitDelta} />
            <DeltaCard delay={160} label="Projected revenue" value={next.revenue} format={(n) => currencyCompact.format(n)} delta={revenueDelta} />
            <DeltaCard
              delay={200}
              label="SKUs at stockout risk"
              value={next.atRisk}
              format={(n) => Math.round(n).toString()}
              delta={next.atRisk - base.atRisk}
              absolute
              invert
            />
          </div>

          <Card delay={240} aria-labelledby="compare-title">
            <CardHeader
              id="compare-title"
              title="Baseline vs. scenario"
              subtitle={`Weekly units, next ${horizon} weeks${filter === 'All' ? '' : ` · ${filter}`}`}
              action={
                <ul className="flex items-center gap-5 text-label-medium text-on-surface-variant">
                  <li className="flex items-center gap-2">
                    <span className="h-[3px] w-5 rounded-full bg-outline" />
                    Baseline
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-[3px] w-5 rounded-full bg-primary" />
                    Scenario
                  </li>
                </ul>
              }
            />
            <div className="h-72" role="img" aria-label="Line chart comparing baseline and scenario weekly unit forecasts">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
                  <CartesianGrid vertical={false} stroke="var(--md-outline-variant)" strokeDasharray="2 6" />
                  <XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 12 }} tickMargin={10} minTickGap={24} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 12 }} tickFormatter={(v: number) => compact.format(v)} width={52} />
                  <Tooltip
                    cursor={{ stroke: 'var(--md-outline)' }}
                    contentStyle={{
                      background: 'var(--md-surface-container-highest)',
                      border: 'none',
                      borderRadius: 12,
                      boxShadow: 'var(--shadow-elevation-2)',
                      color: 'var(--md-on-surface)',
                    }}
                    labelStyle={{ color: 'var(--md-on-surface-variant)', fontSize: 12 }}
                    formatter={(v) => integer.format(Number(v))}
                  />
                  <Line type="monotone" dataKey="baseline" name="Baseline" stroke="var(--md-outline)" strokeWidth={2} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                  <Line type="monotone" dataKey="scenario" name="Scenario" stroke="var(--md-primary)" strokeWidth={3} dot={false} animationDuration={500} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card delay={280} aria-labelledby="impact-title">
            <CardHeader id="impact-title" title="Impact by category" subtitle="Change in forecast units vs. baseline" />
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CATEGORIES.map((c, i) => {
                const delta = (nextTotals[i].units / baseTotals[i].units - 1) * 100
                const width = Math.min(100, Math.abs(delta) * 3)
                return (
                  <li key={c} className="rounded-2xl bg-surface-container-high p-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-title-small text-on-surface">{c}</span>
                      <span className={cn('text-label-large tabular-nums', delta >= 0 ? 'text-tertiary' : 'text-error')}>
                        {delta >= 0 ? '+' : ''}
                        {delta.toFixed(1)}%
                      </span>
                    </div>
                    <div className="relative mt-3 h-2 rounded-full bg-surface-container-highest">
                      <span className="absolute left-1/2 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-outline" />
                      <span
                        className={cn(
                          'absolute top-0 h-2 rounded-full transition-all duration-500 ease-emphasized',
                          delta >= 0 ? 'left-1/2 bg-tertiary' : 'right-1/2 bg-error',
                        )}
                        style={{ width: `${width / 2}%` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
        </div>
      </div>
    </>
  )
}

function DeltaCard({
  label,
  value,
  format,
  delta,
  delay,
  absolute,
  invert,
}: {
  label: string
  value: number
  format: (n: number) => string
  delta: number
  delay: number
  absolute?: boolean
  invert?: boolean
}) {
  const good = invert ? delta <= 0 : delta >= 0
  const neutral = Math.abs(delta) < 0.05
  return (
    <Card as="article" delay={delay} className="flex flex-col gap-2">
      <p className="text-title-small text-on-surface-variant">{label}</p>
      <p className="text-headline-medium text-on-surface">
        <AnimatedNumber value={value} format={format} />
      </p>
      <span
        className={cn(
          'inline-flex h-6 w-fit items-center gap-1 rounded-full px-2 text-label-medium tabular-nums transition-colors duration-300',
          neutral
            ? 'bg-surface-container-highest text-on-surface-variant'
            : good
              ? 'bg-tertiary-container text-on-tertiary-container'
              : 'bg-error-container text-on-error-container',
        )}
      >
        <Icon name={neutral ? 'remove' : delta > 0 ? 'arrow_upward' : 'arrow_downward'} size={14} />
        {absolute ? `${delta > 0 ? '+' : ''}${delta}` : `${delta > 0 ? '+' : ''}${delta.toFixed(1)}%`} vs. baseline
      </span>
    </Card>
  )
}
