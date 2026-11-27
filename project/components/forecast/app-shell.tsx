'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { resetDataset, runForecast, uploadCsv, type LiveForecast } from '@/lib/api'
import { BASELINE_SCENARIO, kpis, type CategoryFilter, type Scenario } from '@/lib/forecast-data'
import { cn } from '@/lib/utils'
import { Button } from '@/components/md/button'
import { SegmentedButton } from '@/components/md/controls'
import { Icon } from '@/components/md/icon'
import { Ripple } from '@/components/md/ripple'
import { SnackbarProvider, useSnackbar } from '@/components/md/snackbar'
import { NavigationBar, NavigationRail, type View } from './navigation'
import { OverviewView } from './overview-view'
import { ProductsView } from './products-view'
import { RegionsView } from './regions-view'
import { ScenariosView } from './scenarios-view'
import { HeroLanding } from './hero-landing'
import { HORIZON_OPTIONS } from './overview-view'
import { TopAppBar } from './top-app-bar'

type ForecastMode = 'Sales' | 'Revenue' | 'Inventory'

const FORECAST_MODES: { value: ForecastMode; label: string; icon: string }[] = [
  { value: 'Sales', label: 'Sales · Units', icon: 'shopping_bag' },
  { value: 'Revenue', label: 'Revenue · $', icon: 'payments' },
  { value: 'Inventory', label: 'Inventory · Stock', icon: 'inventory_2' },
]

export function AppShell() {
  return (
    <SnackbarProvider>
      <ForecastApp />
    </SnackbarProvider>
  )
}

function ForecastApp() {
  const snackbar = useSnackbar()
  const [view, setView] = useState<View>('overview')
  const [filter, setFilter] = useState<CategoryFilter>('All')
  const [horizon, setHorizon] = useState(12)
  const [scenario, setScenario] = useState<Scenario>(BASELINE_SCENARIO)
  const [query, setQuery] = useState('')
  const [dark, setDark] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [fabExtended, setFabExtended] = useState(true)
  const [started, setStarted] = useState(false)
  const [live, setLive] = useState<LiveForecast | null>(null)
  const [domain, setDomain] = useState<ForecastMode>('Sales')
  const [uploadName, setUploadName] = useState<string | null>(null)
  const [datasetName, setDatasetName] = useState('Aura Fashion')
  const [availableModes, setAvailableModes] = useState<ForecastMode[]>(['Sales', 'Revenue', 'Inventory'])
  const [target, setTarget] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [controlsExpanded, setControlsExpanded] = useState(false)
  const lastScroll = useRef(0)
  const mainRef = useRef<HTMLElement>(null)
  const uploadInput = useRef<HTMLInputElement>(null)
  const modeMenuRef = useRef<HTMLDivElement>(null)
  const scenarioTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [modeMenuOpen, setModeMenuOpen] = useState(false)

  useEffect(() => () => {
    if (scenarioTimer.current) clearTimeout(scenarioTimer.current)
  }, [])

  useEffect(() => {
    if (!modeMenuOpen) return
    function dismissMenu(event: PointerEvent) {
      if (event.target instanceof Node && !modeMenuRef.current?.contains(event.target)) {
        setModeMenuOpen(false)
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setModeMenuOpen(false)
    }
    document.addEventListener('pointerdown', dismissMenu)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissMenu)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [modeMenuOpen])

  async function forecast(next?: Partial<{
    domain: ForecastMode
    target: string | null
    uploadName: string | null
    promo: boolean
    intensity: number
    horizonDays: number
    whatIfModifiers: Record<string, string | number | boolean | null>
  }>) {
    const chosenDomain = next?.domain ?? domain
    const chosenTarget = next && 'target' in next ? next.target : target
    const chosenUpload = next && 'uploadName' in next ? next.uploadName : uploadName
    setBusy(true)
    setError(null)
    try {
      const data = await runForecast({
        domain: chosenDomain,
        target: chosenTarget,
        horizon_days: next?.horizonDays ?? Math.min(horizon * 7, 90),
        upload_name: chosenUpload,
        promo_start_day: next?.promo ? 4 : null,
        promo_end_day: next?.promo ? 14 : null,
        promo_intensity: next?.intensity ?? 1.5,
        what_if_modifiers: next?.whatIfModifiers,
      })
      setDomain(chosenDomain)
      setLive(data)
      setTarget(data.target)
      setStarted(true)
      snackbar(`${data.company} · ${data.target} · ${data.horizon_days} days`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Forecast failed')
      snackbar(err instanceof Error ? err.message : 'Forecast failed')
    } finally {
      setBusy(false)
    }
  }

  const atRisk = useMemo(() => kpis('All', horizon, scenario).atRisk, [horizon, scenario])

  function changeHorizon(nextHorizon: number) {
    setHorizon(nextHorizon)
    if (started) forecast({ horizonDays: Math.min(nextHorizon * 7, 90) })
  }

  function changeScenario(nextScenario: Scenario) {
    setScenario(nextScenario)
    if (started) {
      if (scenarioTimer.current) clearTimeout(scenarioTimer.current)
      scenarioTimer.current = setTimeout(() => {
        const promotionChanged = nextScenario.promo !== BASELINE_SCENARIO.promo
        forecast({
          promo: promotionChanged,
          intensity: 1 + nextScenario.promo / 40,
          whatIfModifiers: {
            promotion_percent: nextScenario.promo,
            price_change_percent: nextScenario.price,
            temperature_anomaly_c: nextScenario.temp,
            holiday_calendar: nextScenario.holiday,
          },
        })
      }, 300)
    }
  }

  async function handleUpload(file: File) {
    setBusy(true)
    setError(null)
    try {
      const uploaded = await uploadCsv(file)
      const modes = uploaded.available_modes
        .map((mode) => mode.toLowerCase())
        .filter((mode) => ['sales', 'revenue', 'inventory'].includes(mode))
        .map((mode) => (mode[0].toUpperCase() + mode.slice(1)) as ForecastMode)
      const nextDomain = modes.includes(domain) ? domain : (modes[0] ?? 'Sales')
      const nextTarget = uploaded.products[0] ?? null
      setUploadName(uploaded.upload_name)
      setDatasetName(uploaded.dataset_name)
      setAvailableModes(modes)
      setDomain(nextDomain)
      setTarget(nextTarget)
      await forecast({ domain: nextDomain, target: nextTarget, uploadName: uploaded.upload_name })
      snackbar(`Loaded ${uploaded.dataset_name} · ${modes.join(', ')}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
      setBusy(false)
    }
  }

  async function handleReset() {
    setBusy(true)
    setError(null)
    try {
      await resetDataset()
      setUploadName(null)
      setDatasetName('Aura Fashion')
      setAvailableModes(['Sales', 'Revenue', 'Inventory'])
      setTarget(null)
      await forecast({ uploadName: null, target: null })
      snackbar('Reset to Aura Fashion default dataset')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed')
      setBusy(false)
    }
  }

  function navigate(next: View) {
    setView(next)
    mainRef.current?.scrollTo({ top: 0 })
    setScrolled(false)
    setFabExtended(true)
  }

  function toggleDark() {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
  }

  function refresh() {
    if (refreshing || busy) return
    setRefreshing(true)
    forecast().finally(() => setRefreshing(false))
  }

  function handleQuery(q: string) {
    setQuery(q)
    if (q && view !== 'products') navigate('products')
  }

  function handleScroll(e: React.UIEvent<HTMLElement>) {
    const top = e.currentTarget.scrollTop
    setScrolled(top > 4)
    if (Math.abs(top - lastScroll.current) > 8) {
      setFabExtended(top < lastScroll.current || top < 40)
      lastScroll.current = top
    }
  }

  if (!started) {
    return (
      <HeroLanding
        busy={busy}
        error={error}
        onDemo={(nextDomain) => {
          setUploadName(null)
          setDatasetName('Aura Fashion')
          setAvailableModes(['Sales', 'Revenue', 'Inventory'])
          setTarget(null)
          forecast({ domain: nextDomain, target: null, uploadName: null })
        }}
        onUpload={handleUpload}
      />
    )
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <TopAppBar
        query={query}
        onQuery={handleQuery}
        dark={dark}
        onToggleDark={toggleDark}
        refreshing={refreshing}
        onRefresh={refresh}
        scrolled={scrolled}
      />
      <section className="shrink-0 border-b border-outline-variant/70 bg-surface px-3 py-2 md:px-6" aria-label="Forecast controls">
        <div className="mx-auto max-w-[1440px]">
          <button
            type="button"
            aria-expanded={controlsExpanded}
            aria-controls="forecast-controls-panel"
            onClick={() => setControlsExpanded((expanded) => !expanded)}
            className="flex min-h-9 w-full items-center gap-2 rounded-full px-3 text-left text-label-medium text-on-surface-variant transition-colors hover:bg-surface-container-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Icon name="tune" size={18} />
            <span className="font-medium text-on-surface">Forecast controls</span>
            <span className="rounded-full bg-primary-container px-2.5 py-1 text-label-small text-on-primary-container">
              {domain === 'Sales' ? 'Sales · Units' : domain === 'Revenue' ? 'Revenue · $' : 'Inventory · Stock'}
            </span>
            <span className="hidden truncate rounded-full bg-surface-container-high px-2.5 py-1 text-label-small sm:inline">
              {datasetName} · {uploadName ? 'Custom' : 'Built-in'}
            </span>
            <Icon name={controlsExpanded ? 'expand_less' : 'expand_more'} size={20} className="ml-auto" />
          </button>
          {controlsExpanded && (
          <div id="forecast-controls-panel" className="flex flex-wrap items-center gap-3 pb-2 pt-3">
          <div className="flex items-center gap-2">
            <span className="text-label-medium text-on-surface-variant">Mode</span>
            <div className="relative" ref={modeMenuRef}>
              <button
                type="button"
                aria-label="Choose forecast mode"
                aria-haspopup="menu"
                aria-expanded={modeMenuOpen}
                disabled={busy}
                onClick={() => setModeMenuOpen((open) => !open)}
                className="inline-flex h-10 min-w-40 items-center gap-2 rounded-full border border-primary/40 bg-primary-container px-3 text-on-primary-container shadow-elevation-1 transition-colors hover:bg-primary-container/80 disabled:opacity-50"
              >
                <Icon name={FORECAST_MODES.find((mode) => mode.value === domain)?.icon ?? 'auto_graph'} size={18} />
                <span className="flex-1 text-left text-label-large">
                  {FORECAST_MODES.find((mode) => mode.value === domain)?.label}
                </span>
                <Icon name={modeMenuOpen ? 'expand_less' : 'expand_more'} size={20} />
              </button>
              {modeMenuOpen && (
                <div
                  role="menu"
                  aria-label="Forecast modes"
                  className="absolute left-0 top-full z-50 mt-2 min-w-52 overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest p-1 shadow-elevation-3"
                >
                  {FORECAST_MODES.map((mode) => {
                    const active = domain === mode.value
                    const supported = availableModes.includes(mode.value)
                    return (
                      <button
                        key={mode.value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        disabled={busy || !supported}
                        title={supported ? mode.label : `${mode.value} is not available in this CSV`}
                        onClick={() => {
                          setModeMenuOpen(false)
                          if (supported && !active) forecast({ domain: mode.value, target: null })
                        }}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-label-large transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                          active ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface hover:bg-surface-container-high',
                        )}
                      >
                        <Icon name={mode.icon} filled={active} size={20} />
                        <span className="flex-1">{mode.label}</span>
                        {active && <Icon name="check" size={18} />}
                        {!supported && <span className="text-label-small">Unavailable</span>}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            <span className="rounded-full bg-primary-container px-3 py-1 text-label-small text-on-primary-container">
              Mode: {domain === 'Sales' ? 'Sales (Units)' : domain === 'Revenue' ? 'Revenue ($)' : 'Inventory (Stock)'}
            </span>
          </div>
          <label className="flex h-10 min-w-48 flex-1 items-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-3 text-label-medium text-on-surface-variant sm:max-w-64">
            <Icon name="sell" size={18} />
            <span className="sr-only">Select style</span>
            <select
              aria-label="Select style"
              value={target ?? ''}
              disabled={busy || !live?.skus.length}
              onChange={(event) => forecast({ target: event.target.value })}
              className="min-w-0 flex-1 bg-transparent text-body-medium text-on-surface outline-none"
            >
              {(live?.skus ?? []).map((sku) => <option key={sku} value={sku}>{sku}</option>)}
            </select>
          </label>
          <SegmentedButton
            label="Forecast horizon"
            options={HORIZON_OPTIONS}
            value={horizon}
            onChange={changeHorizon}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-surface-container-high px-3 py-2 text-label-medium text-on-surface-variant">
              Active Dataset: {datasetName} ({uploadName ? 'Custom' : 'Built-in'})
            </span>
            <input
              ref={uploadInput}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                if (file) void handleUpload(file)
                event.currentTarget.value = ''
              }}
            />
            <Button variant="outlined" icon="upload_file" disabled={busy} onClick={() => uploadInput.current?.click()}>
              Upload CSV
            </Button>
            <span className="hidden text-body-small text-on-surface-variant xl:inline">
              One file can contain sales, revenue, and inventory columns.
            </span>
            {uploadName && (
              <Button variant="outlined" icon="restart_alt" disabled={busy} onClick={handleReset}>
                Reset to Default
              </Button>
            )}
          </div>
          </div>
          )}
          {error && <p role="alert" className="mt-2 text-body-small text-error">{error}</p>}
        </div>
      </section>
      <div className="flex min-h-0 flex-1">
        <NavigationRail view={view} onNavigate={navigate} badges={{ products: atRisk }} onFab={refresh} />
        <main
          ref={mainRef}
          onScroll={handleScroll}
          className="min-w-0 flex-1 overflow-y-auto pb-32 md:mb-4 md:mr-4 md:rounded-[28px] md:bg-surface-container-lowest md:pb-8"
        >
          <div key={view} className="md-fade-through mx-auto max-w-[1440px] px-4 pt-4 md:px-6 md:pt-6 lg:px-8 lg:pt-8">
            {view === 'overview' && (
              <OverviewView
                filter={filter}
                onFilter={setFilter}
                horizon={horizon}
                scenario={scenario}
                live={live}
                busy={busy || refreshing}
                onOpenProducts={() => navigate('products')}
              />
            )}
            {view === 'products' && <ProductsView query={query} filter={filter} onFilter={setFilter} scenario={scenario} />}
            {view === 'scenarios' && (
              <ScenariosView
                scenario={scenario}
                onScenario={changeScenario}
                horizon={horizon}
                filter={filter}
                live={live}
                busy={busy}
                onApply={(intensity) => forecast({ promo: true, intensity })}
              />
            )}
            {view === 'regions' && <RegionsView horizon={horizon} scenario={scenario} />}
          </div>
        </main>
      </div>

      <button
        type="button"
        onClick={refresh}
        aria-label="Run new forecast"
        className={cn(
          'state-layer fixed bottom-24 right-4 z-40 flex h-14 items-center gap-3 overflow-hidden rounded-2xl bg-primary-container text-on-primary-container shadow-elevation-3 transition-[width,padding] duration-300 ease-emphasized md:hidden',
          fabExtended ? 'w-[168px] px-4' : 'w-14 px-4',
        )}
      >
        <Icon name="auto_graph" />
        <span
          className={cn(
            'whitespace-nowrap text-label-large transition-opacity duration-200',
            fabExtended ? 'opacity-100' : 'opacity-0',
          )}
        >
          Run forecast
        </span>
        <Ripple />
      </button>

      <NavigationBar view={view} onNavigate={navigate} badges={{ products: atRisk }} />
    </div>
  )
}
