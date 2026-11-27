'use client'

import { useMemo } from 'react'
import { PROFILES, compact, regionRows, type Scenario } from '@/lib/forecast-data'
import { LinearProgress } from '@/components/md/controls'
import { Icon } from '@/components/md/icon'
import { Card, PageHeader, TrendBadge } from './surface'

export function RegionsView({ horizon, scenario }: { horizon: number; scenario: Scenario }) {
  const rows = useMemo(() => regionRows(horizon, scenario), [horizon, scenario])
  const max = Math.max(...rows.map((r) => r.units))
  const totalStores = rows.reduce((a, r) => a + r.stores, 0)

  return (
    <>
      <PageHeader
        eyebrow={`${rows.length} regions · ${totalStores} stores`}
        title="Regional demand"
        description={`Forecast units by region for the next ${horizon} weeks, with fill rate and the category driving the most demand.`}
      />
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((r, i) => (
          <li key={r.name}>
            <Card as="article" delay={80 + i * 50} className="flex h-full flex-col gap-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-title-large text-on-surface">{r.name}</h2>
                  <p className="text-body-medium text-on-surface-variant">{r.stores} stores</p>
                </div>
                <TrendBadge value={r.change} />
              </div>
              <div>
                <p className="text-display-small tabular-nums text-on-surface">{compact.format(r.units)}</p>
                <p className="text-body-small text-on-surface-variant">forecast units</p>
                <LinearProgress value={(r.units / max) * 100} className="mt-3" />
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-2">
                <span className="inline-flex h-8 items-center gap-2 rounded-lg border border-outline-variant px-3 text-label-large text-on-surface-variant">
                  <Icon name={PROFILES[r.top].icon} size={18} />
                  Top: {r.top}
                </span>
                <span className="inline-flex h-8 items-center gap-2 rounded-lg border border-outline-variant px-3 text-label-large text-on-surface-variant">
                  <Icon name="local_shipping" size={18} />
                  {r.fillRate}% fill rate
                </span>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </>
  )
}
