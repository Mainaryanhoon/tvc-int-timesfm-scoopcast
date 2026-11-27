'use client'

import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import type { ExecutiveInsights } from '@/lib/api'
import { Icon } from '@/components/md/icon'

export function ExecutiveInsightsCard({ insights, loading }: { insights?: ExecutiveInsights; loading?: boolean }) {
  const content = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!insights || loading || !content.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-insight]',
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.08, ease: 'power2.out' },
      )
    }, content)
    return () => ctx.revert()
  }, [insights, loading])

  if (!insights && !loading) return null

  return (
    <section
      aria-labelledby="gemini-insights-title"
      aria-busy={loading}
      className="relative overflow-hidden rounded-3xl p-[2px]"
    >
      <div className="md-gemini absolute inset-0 opacity-70" aria-hidden="true" />
      <div ref={content} className="relative h-full rounded-[22px] bg-surface-container-lowest p-5 md:p-6">
        <div className="mb-5 flex items-center gap-3">
          <span className="md-gemini flex size-10 items-center justify-center rounded-full text-white">
            <Icon name="auto_awesome" filled size={20} />
          </span>
          <div>
            <h2 id="gemini-insights-title" className="text-title-large text-on-surface">
              Gemini Strategic Intelligence
            </h2>
            <p className="text-body-small text-on-surface-variant">Powered by TimesFM 3.0 + Gemini</p>
          </div>
        </div>

        {loading || !insights ? (
          <div className="space-y-4" role="status" aria-label="Generating executive insights">
            <span className="md-shimmer block h-6 w-4/5 rounded-full" />
            <span className="md-shimmer block h-4 w-full rounded-full" />
            <span className="md-shimmer block h-4 w-3/4 rounded-full" />
            <span className="md-shimmer block h-20 rounded-2xl" />
          </div>
        ) : (
          <div className="space-y-4">
            <div data-insight>
              <h3 className="text-headline-small text-on-surface">{insights.headline}</h3>
              <p className="mt-2 text-body-medium leading-relaxed text-on-surface-variant">{insights.rationale}</p>
            </div>
            <div className="grid gap-3">
              {insights.recommended_actions.map((action) => (
                <article key={action.title} data-insight className="rounded-2xl bg-surface-container p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-title-small text-on-surface">{action.title}</h3>
                    <span className="rounded-full bg-tertiary-container px-2.5 py-1 text-label-small text-on-tertiary-container">
                      {action.impact}
                    </span>
                  </div>
                  <p className="mt-2 text-body-medium text-on-surface-variant">{action.detail}</p>
                </article>
              ))}
            </div>
            {insights.risk_alert && (
              <p data-insight className="flex items-start gap-2 rounded-full bg-warning-container px-3 py-2 text-body-small text-on-warning-container">
                <Icon name="warning" size={18} />
                <span>{insights.risk_alert}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
