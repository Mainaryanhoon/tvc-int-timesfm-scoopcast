export type ForecastPoint = {
  date: string
  expected: number
  lower: number
  upper: number
  scenario?: number
  opening_stock?: number
  expected_closing_stock?: number
}

export type ExecutiveInsights = {
  headline: string
  rationale: string
  recommended_actions: { title: string; detail: string; impact: string }[]
  risk_alert: string
}

export type LiveForecast = {
  company: string
  domain: string
  target: string
  unit: string
  horizon_days: number
  start: string
  end: string
  history: { date: string; value: number }[]
  forecast: ForecastPoint[]
  kpis: {
    expected: number
    average_daily: number
    best_case: number
    conservative: number
    scenario_total: number | null
    scenario_difference: number | null
    confidence: number
  }
  buildup: { label: string; value: number }[]
  regions: { name: string; units: number; share: number }[]
  why: string
  action: string
  inventory: Record<string, number | string | boolean | null> | null
  insights: ExecutiveInsights
  benchmark: { baseline_total: number; change_percent: number }
  skus: string[]
}

export type ForecastQuery = {
  domain: string
  target?: string | null
  horizon_days: number
  known_future_signals?: string[]
  promo_start_day?: number | null
  promo_end_day?: number | null
  promo_intensity?: number
  what_if_modifiers?: Record<string, string | number | boolean | null>
  upload_name?: string | null
}

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:8000'

async function parseError(res: Response) {
  try {
    const body = await res.json()
    return body.detail || res.statusText
  } catch {
    return res.statusText
  }
}

export async function getHealth() {
  const res = await fetch(`${API}/api/health`)
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<{ status: string; model: string }>
}

export async function getPresets() {
  const res = await fetch(`${API}/api/presets`)
  if (!res.ok) throw new Error(await parseError(res))
  return res.json()
}

export async function runForecast(query: ForecastQuery): Promise<LiveForecast> {
  const res = await fetch(`${API}/api/forecast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(query),
  })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json()
}

export type UploadResult = {
  status: string
  upload_name: string
  dataset_name: string
  available_modes: string[]
  products: string[]
  row_count: number
}

export async function uploadCsv(file: File): Promise<UploadResult> {
  const body = new FormData()
  body.append('file', file)
  const res = await fetch(`${API}/api/upload`, { method: 'POST', body })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<UploadResult>
}

export async function resetDataset() {
  const res = await fetch(`${API}/api/reset`, { method: 'POST' })
  if (!res.ok) throw new Error(await parseError(res))
  return res.json() as Promise<{
    status: string
    dataset_name: string
    available_modes: string[]
    products: string[]
    row_count: number
  }>
}
