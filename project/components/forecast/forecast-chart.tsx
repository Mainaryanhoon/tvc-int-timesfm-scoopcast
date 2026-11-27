'use client'

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { compact, integer, weekLabel, type SeriesPoint } from '@/lib/forecast-data'

type TooltipPayload = { payload: SeriesPoint }

function ChartTooltip({
  active,
  payload,
  unitLabel,
  historyLabel,
}: {
  active?: boolean
  payload?: TooltipPayload[]
  unitLabel: string
  historyLabel: string
}) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  const isForecast = point.actual === undefined
  return (
    <div className="min-w-44 rounded-xl bg-surface-container-highest px-4 py-3 text-on-surface shadow-elevation-2">
      <p className="text-label-medium text-on-surface-variant">Week of {point.week}</p>
      <p className="mt-1 text-title-medium tabular-nums">
        {integer.format((isForecast ? point.forecast : point.actual) ?? 0)} {unitLabel}
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 text-body-small text-on-surface-variant">
        <span className={isForecast ? 'size-2 rounded-full bg-primary' : 'size-2 rounded-full bg-on-surface-variant'} />
        {isForecast ? 'Forecast' : historyLabel}
      </p>
      {isForecast && point.range && (
        <p className="mt-2 border-t border-outline-variant pt-2 text-body-small text-on-surface-variant tabular-nums">
          80% interval: {compact.format(point.range[0])} – {compact.format(point.range[1])}
        </p>
      )}
    </div>
  )
}

export function ForecastChart({
  data,
  height = 320,
  unitLabel = 'units',
  historyLabel = 'Actual sales',
}: {
  data: SeriesPoint[]
  height?: number
  unitLabel?: string
  historyLabel?: string
}) {
  return (
    <div style={{ height }} className="w-full" role="img" aria-label={`${historyLabel} and forecast in ${unitLabel} with an 80 percent confidence band`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: -8 }}>
          <defs>
            <linearGradient id="band" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--md-primary)" stopOpacity={0.24} />
              <stop offset="100%" stopColor="var(--md-primary)" stopOpacity={0.08} />
            </linearGradient>
            <linearGradient id="history" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--md-on-surface-variant)" stopOpacity={0.14} />
              <stop offset="100%" stopColor="var(--md-on-surface-variant)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--md-outline-variant)" strokeDasharray="2 6" />
          <XAxis
            dataKey="week"
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 12 }}
            interval="preserveStartEnd"
            minTickGap={28}
            tickMargin={10}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--md-on-surface-variant)', fontSize: 12 }}
            tickFormatter={(v: number) => compact.format(v)}
            width={52}
          />
          <Tooltip content={<ChartTooltip unitLabel={unitLabel} historyLabel={historyLabel} />} cursor={{ stroke: 'var(--md-outline)', strokeWidth: 1 }} />
          <Area
            type="monotone"
            dataKey="actual"
            stroke="none"
            fill="url(#history)"
            animationDuration={900}
            animationEasing="ease-out"
            isAnimationActive
          />
          <Area
            type="monotone"
            dataKey="range"
            stroke="none"
            fill="url(#band)"
            animationDuration={900}
            animationBegin={200}
            animationEasing="ease-out"
          />
          <ReferenceLine
            x={weekLabel(-1)}
            stroke="var(--md-outline)"
            strokeDasharray="3 3"
            label={{ value: 'Today', position: 'insideTopRight', fill: 'var(--md-on-surface-variant)', fontSize: 12 }}
          />
          <Line
            type="monotone"
            dataKey="actual"
            stroke="var(--md-on-surface-variant)"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 5, strokeWidth: 0, fill: 'var(--md-on-surface-variant)' }}
            animationDuration={900}
          />
          <Line
            type="monotone"
            dataKey="forecast"
            stroke="var(--md-primary)"
            strokeWidth={3}
            strokeLinecap="round"
            dot={false}
            activeDot={{ r: 6, strokeWidth: 3, stroke: 'var(--md-surface-container)', fill: 'var(--md-primary)' }}
            animationDuration={1100}
            animationBegin={250}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ChartLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-label-medium text-on-surface-variant">
      <li className="flex items-center gap-2">
        <span className="h-[3px] w-5 rounded-full bg-on-surface-variant" />
        Actual
      </li>
      <li className="flex items-center gap-2">
        <span className="h-[3px] w-5 rounded-full bg-primary" />
        Forecast
      </li>
      <li className="flex items-center gap-2">
        <span className="h-3 w-5 rounded-sm bg-primary/20" />
        80% confidence
      </li>
    </ul>
  )
}
