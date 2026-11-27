export const CATEGORIES = [
  'Outerwear',
  'Knitwear',
  'Denim',
  'Activewear',
  'Footwear',
  'Accessories',
] as const

export type Category = (typeof CATEGORIES)[number]
export type CategoryFilter = Category | 'All'

export type Scenario = {
  promo: number
  price: number
  temp: number
  holiday: boolean
}

export const BASELINE_SCENARIO: Scenario = { promo: 10, price: 0, temp: 0, holiday: true }

const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const TODAY = Date.UTC(2026, 10, 23)
export const HISTORY_WEEKS = 16

type Profile = {
  base: number
  price: number
  winter: number
  newYear: number
  weather: number
  accuracy: number
  icon: string
}

export const PROFILES: Record<Category, Profile> = {
  Outerwear: { base: 3200, price: 148, winter: 0.62, newYear: 0, weather: -0.06, accuracy: 93.2, icon: 'styler' },
  Knitwear: { base: 2600, price: 78, winter: 0.4, newYear: 0, weather: -0.04, accuracy: 94.8, icon: 'checkroom' },
  Denim: { base: 2900, price: 92, winter: 0.05, newYear: 0, weather: 0, accuracy: 96.1, icon: 'apparel' },
  Activewear: { base: 2400, price: 64, winter: -0.1, newYear: 0.48, weather: 0.01, accuracy: 91.4, icon: 'sprint' },
  Footwear: { base: 1800, price: 118, winter: 0.15, newYear: 0.1, weather: -0.01, accuracy: 92.7, icon: 'steps' },
  Accessories: { base: 2100, price: 38, winter: 0.25, newYear: -0.1, weather: -0.02, accuracy: 95.3, icon: 'diamond' },
}

function noise(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}

function categorySeed(category: Category) {
  return CATEGORIES.indexOf(category) + 1
}

export function weekLabel(offset: number) {
  return new Date(TODAY + offset * WEEK_MS).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function winterness(offset: number) {
  const ramp = Math.max(0, Math.min(1, (offset + 10) / 14))
  return offset > 8 ? ramp * 0.85 : ramp
}

const HOLIDAY_CURVE: Record<number, number> = {
  0: 1.48,
  1: 1.14,
  2: 1.2,
  3: 1.36,
  4: 1.28,
  5: 0.86,
  6: 1.06,
}

function holiday(offset: number, enabled: boolean) {
  if (!enabled) return 1
  return HOLIDAY_CURVE[offset] ?? 1
}

export function scenarioLift(category: Category, s: Scenario) {
  const promo = 1 + (s.promo - BASELINE_SCENARIO.promo) * 0.011
  const price = 1 - s.price * 0.013
  const weather = 1 + PROFILES[category].weather * s.temp
  return promo * price * weather
}

function units(category: Category, offset: number, s: Scenario) {
  const p = PROFILES[category]
  const seed = categorySeed(category) * 100 + offset
  const newYear = offset === 6 || offset === 7 ? 1 + p.newYear : 1
  const trend = 1 + offset * 0.004
  const isForecast = offset >= 0
  const jitter = isForecast ? 0.98 + noise(seed) * 0.04 : 0.92 + noise(seed) * 0.16
  const lift = isForecast ? scenarioLift(category, s) : 1
  const hol = isForecast ? holiday(offset, s.holiday) : 1
  return p.base * (1 + p.winter * winterness(offset)) * newYear * trend * jitter * lift * hol
}

function selected(filter: CategoryFilter): Category[] {
  return filter === 'All' ? [...CATEGORIES] : [filter]
}

export type SeriesPoint = {
  week: string
  actual?: number
  forecast?: number
  range?: [number, number]
}

export function forecastSeries(filter: CategoryFilter, horizon: number, s: Scenario): SeriesPoint[] {
  const cats = selected(filter)
  const points: SeriesPoint[] = []
  for (let o = -HISTORY_WEEKS; o < horizon; o++) {
    const value = Math.round(cats.reduce((sum, c) => sum + units(c, o, s), 0))
    if (o < 0) {
      points.push({ week: weekLabel(o), actual: value })
    } else {
      const spread = 0.04 + o * 0.012
      points.push({
        week: weekLabel(o),
        forecast: value,
        range: [Math.round(value * (1 - spread)), Math.round(value * (1 + spread))],
      })
    }
  }
  const lastActual = points[HISTORY_WEEKS - 1]
  lastActual.forecast = lastActual.actual
  lastActual.range = [lastActual.actual!, lastActual.actual!]
  return points
}

export function compareSeries(filter: CategoryFilter, horizon: number, s: Scenario) {
  const cats = selected(filter)
  return Array.from({ length: horizon }, (_, o) => ({
    week: weekLabel(o),
    baseline: Math.round(cats.reduce((sum, c) => sum + units(c, o, BASELINE_SCENARIO), 0)),
    scenario: Math.round(cats.reduce((sum, c) => sum + units(c, o, s), 0)),
  }))
}

function revenueMultiplier(s: Scenario) {
  return (1 - s.promo / 100) * (1 + s.price / 100)
}

export function categoryTotals(horizon: number, s: Scenario) {
  const rows = CATEGORIES.map((c) => {
    let total = 0
    let base = 0
    for (let o = 0; o < horizon; o++) {
      total += units(c, o, s)
      base += units(c, o, BASELINE_SCENARIO)
    }
    const yoy = (categorySeed(c) * 7.3) % 22 - 6
    return {
      category: c,
      units: Math.round(total),
      revenue: Math.round(total * PROFILES[c].price * revenueMultiplier(s)),
      yoy: Math.round((yoy + (total / base - 1) * 100) * 10) / 10,
    }
  })
  const sum = rows.reduce((a, r) => a + r.units, 0)
  return rows.map((r) => ({ ...r, share: r.units / sum }))
}

export function kpis(filter: CategoryFilter, horizon: number, s: Scenario) {
  const totals = categoryTotals(horizon, s).filter((r) => filter === 'All' || r.category === filter)
  const unitsSum = totals.reduce((a, r) => a + r.units, 0)
  const revenue = totals.reduce((a, r) => a + r.revenue, 0)
  const yoy = totals.reduce((a, r) => a + r.yoy * r.units, 0) / unitsSum
  const accuracy =
    totals.reduce((a, r) => a + PROFILES[r.category].accuracy * r.units, 0) / unitsSum
  const atRisk = SKUS.filter((k) => (filter === 'All' || k.category === filter) && skuStatus(k, s) === 'Reorder').length
  return { units: unitsSum, revenue, yoy, accuracy, atRisk }
}

export type Sku = {
  id: string
  name: string
  category: Category
  colorway: string
  swatch: string
  price: number
  units: number
  yoy: number
  cover: number
  confidence: number
}

export const SKUS: Sku[] = [
  { id: 'NW-OW-1042', name: 'Alpine Down Parka', category: 'Outerwear', colorway: 'Forest', swatch: '#2f4f3a', price: 248, units: 4820, yoy: 38.2, cover: 1.8, confidence: 91 },
  { id: 'NW-OW-1107', name: 'Harbor Wool Peacoat', category: 'Outerwear', colorway: 'Navy', swatch: '#1f2a44', price: 198, units: 2310, yoy: 12.4, cover: 4.6, confidence: 88 },
  { id: 'NW-OW-1183', name: 'Quilted Liner Vest', category: 'Outerwear', colorway: 'Camel', swatch: '#b08a5b', price: 89, units: 1980, yoy: -4.1, cover: 7.9, confidence: 84 },
  { id: 'NW-KN-2210', name: 'Merino Crew Sweater', category: 'Knitwear', colorway: 'Oatmeal', swatch: '#d9cbb3', price: 98, units: 3640, yoy: 18.7, cover: 2.4, confidence: 93 },
  { id: 'NW-KN-2254', name: 'Cable Knit Cardigan', category: 'Knitwear', colorway: 'Ivory', swatch: '#efe8da', price: 118, units: 1720, yoy: 6.2, cover: 5.3, confidence: 89 },
  { id: 'NW-KN-2291', name: 'Fleece Half-Zip', category: 'Knitwear', colorway: 'Slate', swatch: '#5b6670', price: 72, units: 2890, yoy: 9.9, cover: 3.9, confidence: 90 },
  { id: 'NW-DN-3015', name: 'Relaxed Selvedge Jean', category: 'Denim', colorway: 'Indigo', swatch: '#2b3a67', price: 128, units: 2140, yoy: -2.8, cover: 11.2, confidence: 95 },
  { id: 'NW-DN-3062', name: 'High-Rise Straight Jean', category: 'Denim', colorway: 'Vintage Blue', swatch: '#6f8fb5', price: 98, units: 3310, yoy: 7.5, cover: 6.1, confidence: 96 },
  { id: 'NW-AC-4120', name: 'Thermal Run Tight', category: 'Activewear', colorway: 'Black', swatch: '#1c1c1c', price: 68, units: 2760, yoy: 24.1, cover: 2.9, confidence: 86 },
  { id: 'NW-AC-4188', name: 'Studio Seamless Legging', category: 'Activewear', colorway: 'Plum', swatch: '#5e3a5a', price: 78, units: 3080, yoy: 31.6, cover: 2.2, confidence: 87 },
  { id: 'NW-FW-5031', name: 'Trail Runner 2', category: 'Footwear', colorway: 'Moss', swatch: '#6b7a4b', price: 138, units: 1460, yoy: 4.4, cover: 5.8, confidence: 90 },
  { id: 'NW-FW-5077', name: 'Suede Chelsea Boot', category: 'Footwear', colorway: 'Tobacco', swatch: '#7a4e2d', price: 178, units: 1190, yoy: 15.3, cover: 3.4, confidence: 89 },
  { id: 'NW-AX-6012', name: 'Cashmere Rib Beanie', category: 'Accessories', colorway: 'Heather', swatch: '#a3a3a8', price: 58, units: 4150, yoy: 21.8, cover: 2.7, confidence: 92 },
  { id: 'NW-AX-6049', name: 'Leather Crossbody', category: 'Accessories', colorway: 'Cognac', swatch: '#9c5a2b', price: 148, units: 980, yoy: -7.6, cover: 12.4, confidence: 85 },
]

export type SkuStatus = 'Reorder' | 'Healthy' | 'Overstock'

export function skuUnits(sku: Sku, s: Scenario) {
  return Math.round(sku.units * scenarioLift(sku.category, s))
}

export function skuCover(sku: Sku, s: Scenario) {
  return Math.round((sku.cover / scenarioLift(sku.category, s)) * 10) / 10
}

export function skuStatus(sku: Sku, s: Scenario): SkuStatus {
  const cover = skuCover(sku, s)
  if (cover < 3) return 'Reorder'
  if (cover > 10) return 'Overstock'
  return 'Healthy'
}

export function skuSpark(sku: Sku, s: Scenario) {
  const seed = Number(sku.id.slice(-4))
  const lift = scenarioLift(sku.category, s)
  return Array.from({ length: 12 }, (_, i) => {
    const trend = 1 + (sku.yoy / 100) * (i / 11)
    const wobble = 0.9 + noise(seed + i) * 0.2
    const value = (sku.units / 4) * trend * wobble * (i >= 8 ? lift : 1)
    return { i, value: Math.round(value) }
  })
}

export const REGIONS = [
  { name: 'Northeast', stores: 42, share: 0.24, cold: 1, top: 'Outerwear' as Category },
  { name: 'Midwest', stores: 31, share: 0.17, cold: 0.9, top: 'Knitwear' as Category },
  { name: 'Pacific Northwest', stores: 18, share: 0.11, cold: 0.6, top: 'Outerwear' as Category },
  { name: 'West Coast', stores: 37, share: 0.2, cold: 0.1, top: 'Activewear' as Category },
  { name: 'Southeast', stores: 29, share: 0.16, cold: 0.2, top: 'Denim' as Category },
  { name: 'Southwest', stores: 21, share: 0.12, cold: 0, top: 'Footwear' as Category },
]

export function regionRows(horizon: number, s: Scenario) {
  const total = kpis('All', horizon, s).units
  return REGIONS.map((r, i) => {
    const weatherEffect = -s.temp * 0.035 * r.cold
    const base = (noise(i + 40) * 18 - 4) / 100
    const change = Math.round((base + weatherEffect) * 1000) / 10
    return {
      ...r,
      units: Math.round(total * r.share * (1 + weatherEffect)),
      change,
      fillRate: Math.round((0.86 + noise(i + 90) * 0.12) * 1000) / 10,
    }
  })
}

export const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
export const currencyCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})
export const integer = new Intl.NumberFormat('en-US')
export const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
