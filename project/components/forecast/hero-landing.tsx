'use client'

import { useEffect, useState } from 'react'
import { getHealth } from '@/lib/api'

type HeroProps = {
  busy: boolean
  error: string | null
  onDemo: (domain: 'Sales' | 'Revenue' | 'Inventory') => void
  onUpload: (file: File) => void
}

export function HeroLanding({ busy, error, onDemo, onUpload }: HeroProps) {
  const [domain, setDomain] = useState<'Sales' | 'Revenue' | 'Inventory'>('Sales')
  const [status, setStatus] = useState('Checking TimesFM…')

  useEffect(() => {
    getHealth()
      .then((h) => setStatus(h.status))
      .catch(() => setStatus('Start the API on port 8000'))
  }, [])

  return (
    <main className="min-h-dvh bg-[#f8fafc] text-[#202124]">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-10 md:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#5f6368]">Gemini Enterprise × Tatvic · ScoopCast</p>
        <div className="max-w-3xl">
          <h1 className="bg-gradient-to-r from-[#1a73e8] via-[#6366f1] to-[#7c4dff] bg-clip-text text-5xl font-semibold leading-tight text-transparent md:text-6xl">
            Aura Fashion demand, before the season lands.
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-[#3c4043]">
            ScoopCast turns daily apparel history into a TimesFM 3.0 forecast for sales, revenue, and inventory.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ['Sales', 'Units by style, with a best-to-worst band.'],
            ['Revenue', 'Same calendar, priced through to dollars.'],
            ['Inventory', 'On-hand roll-forward and shortage risk.'],
          ].map(([title, copy]) => (
            <button
              key={title}
              type="button"
              onClick={() => setDomain(title as 'Sales' | 'Revenue' | 'Inventory')}
              className={`rounded-3xl border bg-white p-5 text-left shadow-sm ${domain === title ? 'border-[#1a73e8]' : 'border-[#e8eaed]'}`}
            >
              <p className="text-sm font-semibold">{title}</p>
              <p className="mt-2 text-sm text-[#5f6368]">{copy}</p>
            </button>
          ))}
        </div>
        <section className="rounded-3xl border border-[#e8eaed] bg-white p-6">
          <h2 className="text-xl font-semibold">What your file must contain</h2>
          <p className="mt-2 text-sm text-[#3c4043]">
            Upload one CSV with a <code>date</code> and a <code>product_name</code> or <code>component_id</code>.
            Include any combination of <code>units_sold</code>, <code>revenue</code>, <code>component_demand</code>, and inventory columns.
            Sales forecasts need at least 30 valid numeric rows; available modes are detected automatically.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => onDemo(domain)}
              className="rounded-full bg-[#1a73e8] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? 'Running TimesFM…' : `Use Aura Fashion ${domain} demo`}
            </button>
            <label className="cursor-pointer rounded-full border border-[#dadce0] px-5 py-3 text-sm font-semibold">
              Upload CSV
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) onUpload(file)
                  e.currentTarget.value = ''
                }}
              />
            </label>
            <span className="text-sm text-[#5f6368]">{status}</span>
          </div>
          {error && <p className="mt-4 text-sm text-[#b3261e]">{error}</p>}
        </section>
      </div>
    </main>
  )
}
