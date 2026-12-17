import type {
  FuelRecord,
  IncomeRecord,
  MaintenanceRecord,
  OdometerReading,
  ScheduleStatus,
  Vehicle,
} from './types'
import { addDaysISO, addMonthsISO, todayISO } from './format'

/**
 * §6 business rules — single source of truth. Dashboard, Income and Reports
 * all use these helpers; the distance driven is NEVER recomputed per page.
 */

const DAY_MS = 86400000
const ALL_PERIOD_START = '0001-01-01'
const MIN_PAIR = 2 // need 2 readings to derive a distance
const PER_100_KM = 100
const APPROACHING_DAYS = 30
const PREV_PERIOD_END_OFFSET = -1 // day before the current period starts
const ISO_DATE_LEN = 10

export function inPeriod(date: string, from: string): boolean {
  return date >= from && date <= todayISO()
}

export function inRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to
}

/**
 * Distance driven for the period: max(odometer) − min(odometer) across the
 * period's fuel records; 0 when fewer than 2 records.
 */
export function distanceDriven(fuel: FuelRecord[], from: string, to?: string): number {
  const end = to ?? todayISO()
  const inP = fuel.filter((r) => inRange(r.date, from, end))
  if (inP.length < MIN_PAIR) return 0
  const oms = inP.map((r) => Number(r.odometer))
  return Math.max(...oms) - Math.min(...oms)
}

/**
 * Distance from explicit odometer readings (preferred over fuel-derived):
 * max − min reading inside [from, to]; null when fewer than 2.
 */
export function distanceFromReadings(
  readings: OdometerReading[],
  from: string,
  to: string,
): number | null {
  const inP = readings.filter((r) => inRange(r.recorded_at.slice(0, ISO_DATE_LEN), from, to))
  if (inP.length < MIN_PAIR) return null
  const vals = inP.map((r) => Number(r.reading))
  const dist = Math.max(...vals) - Math.min(...vals)
  return dist > 0 ? dist : null
}

export function avgFuelConsumptionLpm(fuel: FuelRecord[], from: string, to?: string): number | null {
  const end = to ?? todayISO()
  const fills = fuel
    .filter((r) => inRange(r.date, from, end))
    .filter((r) => Number(r.full_tank) && Number(r.quantity_l) > 0)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
  // Consecutive full-tank refills: litres over km between the two fills.
  const totals = fills.reduce<{ litres: number; km: number }>((acc, r, i) => {
    if (i === 0) return acc
    const span = Number(r.odometer) - Number(fills[i - 1].odometer)
    return {
      litres: acc.litres + Number(r.quantity_l),
      km: acc.km + (span > 0 ? span : 0),
    }
  }, { litres: 0, km: 0 })
  if (fills.length < MIN_PAIR || totals.km <= 0) return null
  return (totals.litres / totals.km) * PER_100_KM
}

/** Per-record computed full-tank consumption (l/100 km). */
export function recordConsumptionLpm(prev: FuelRecord | null, curr: FuelRecord): number | null {
  if (!prev || !Number(curr.full_tank)) return null
  const km = Number(curr.odometer) - Number(prev.odometer)
  if (km <= 0 || Number(curr.quantity_l) <= 0) return null
  return (Number(curr.quantity_l) / km) * PER_100_KM
}

/** Start of the previous period of equal length; null when from === ALL_PERIOD_START (all time). */
export function previousPeriodRange(
  from: string,
  to: string,
  today = todayISO(),
): { from: string; to: string } | null {
  if (from === ALL_PERIOD_START) return null
  const curStart = from
  const curEnd = to
  const curLengthMs = new Date(`${curEnd}T00:00:00`).getTime() - new Date(`${curStart}T00:00:00`).getTime()
  if (curLengthMs <= 0) return null
  const prevEnd = addDaysISO(curStart, PREV_PERIOD_END_OFFSET)
  const prevStart = addDaysISO(prevEnd, -Math.round(curLengthMs / DAY_MS))
  return { from: prevStart, to: prevEnd }
}

export interface PeriodAggregates {
  distanceKm: number | null
  totalFuel: number
  totalMaintenance: number
  totalManualExpenses: number
  totalExpenses: number
  totalIncome: number
  netProfit: number
  profitMargin: number | null
  costPerKm: number | null
  incomePerKm: number | null
  avgFuelLpm: number | null
  fuelRecords: number
}

export function inPeriod(date: string, from: string): boolean {
  return date >= from && date <= todayISO()
}

export function inRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to
}

/**
 * Distance driven for the period: max(odometer) − min(odometer) across the
 * period's fuel records; 0 when fewer than 2 records.
 */
export function distanceDriven(fuel: FuelRecord[], from: string): number {
  const inP = fuel.filter((r) => inPeriod(r.date, from))
  if (inP.length < MIN_PAIR) return 0
  const oms = inP.map((r) => Number(r.odometer))
  return Math.max(...oms) - Math.min(...oms)
}

/**
 * Distance from explicit odometer readings (preferred over fuel-derived):
 * max − min reading inside [from, to]; null when fewer than 2.
 */
export function distanceFromReadings(
  readings: OdometerReading[],
  from: string,
  to: string,
): number | null {
  const inP = readings.filter((r) => inRange(r.recorded_at.slice(0, ISO_DATE_LEN), from, to))
  if (inP.length < MIN_PAIR) return null
  const vals = inP.map((r) => Number(r.reading))
  const dist = Math.max(...vals) - Math.min(...vals)
  return dist > 0 ? dist : null
}

export function avgFuelConsumptionLpm(fuel: FuelRecord[], from: string): number | null {
  const fills = fuel
    .filter((r) => inPeriod(r.date, from))
    .filter((r) => Number(r.full_tank) && Number(r.quantity_l) > 0)
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
  // Consecutive full-tank refills: litres over km between the two fills.
  const totals = fills.reduce<{ litres: number; km: number }>((acc, r, i) => {
    if (i === 0) return acc
    const span = Number(r.odometer) - Number(fills[i - 1].odometer)
    return {
      litres: acc.litres + Number(r.quantity_l),
      km: acc.km + (span > 0 ? span : 0),
    }
  }, { litres: 0, km: 0 })
  if (fills.length < MIN_PAIR || totals.km <= 0) return null
  return (totals.litres / totals.km) * PER_100_KM
}

/** Per-record computed full-tank consumption (l/100 km). */
export function recordConsumptionLpm(prev: FuelRecord | null, curr: FuelRecord): number | null {
  if (!prev || !Number(curr.full_tank)) return null
  const km = Number(curr.odometer) - Number(prev.odometer)
  if (km <= 0 || Number(curr.quantity_l) <= 0) return null
  return (Number(curr.quantity_l) / km) * PER_100_KM
}

export function computeAggregates(
  fuel: FuelRecord[],
  maintenance: MaintenanceRecord[],
  expenses: { date: string; amount: number }[],
  income: IncomeRecord[],
  from: string,
  to: string,
): PeriodAggregates {
  const f = fuel.filter((r) => inRange(r.date, from, to))
  const m = maintenance.filter((r) => inRange(r.date, from, to))
  const e = expenses.filter((r) => inRange(r.date, from, to))
  const i = income.filter((r) => inRange(r.date, from, to))

  const totalFuel = f.reduce((s, r) => s + Number(r.total_amount), 0)
  const totalMaintenance = m.reduce((s, r) => s + Number(r.cost), 0)
  const totalManualExpenses = e.reduce((s, r) => s + Number(r.amount), 0)
  const totalExpenses = totalFuel + totalMaintenance + totalManualExpenses
  const totalIncome = i.reduce((s, r) => s + Number(r.amount), 0)

  const netProfit = totalIncome - totalExpenses
  const profitMargin = totalIncome > 0 ? netProfit / totalIncome : null

  const dist = distanceDriven(f, from, to)
  const distOrNull: number | null = dist > 0 ? dist : null

  return {
    distanceKm: distOrNull,
    totalFuel,
    totalMaintenance,
    totalManualExpenses,
    totalExpenses,
    totalIncome,
    netProfit,
    profitMargin,
    costPerKm: distOrNull != null ? totalExpenses / distOrNull : null,
    incomePerKm: distOrNull != null ? totalIncome / distOrNull : null,
    avgFuelLpm: avgFuelConsumptionLpm(f, from, to),
    fuelRecords: f.length,
  }
}

/** §6: maintenance status — overdue / approaching / ok. */
export function scheduleStatus(
  s: {
    interval_km: number
    interval_months: number
    last_service_odometer: number
    last_service_date: string | null
  },
  currentOdometer: number,
  thresholdKm: number,
  today = todayISO(),
): ScheduleStatus {
  const kmDue = Number(s.interval_km) > 0
  const monthDue = Number(s.interval_months) > 0

  let remainingKm: number | null = null
  let remainingDays: number | null = null

  if (kmDue) {
    remainingKm = Number(s.last_service_odometer) + Number(s.interval_km) - Number(currentOdometer)
  }
  if (monthDue && s.last_service_date) {
    const dueIso = addMonthsISO(s.last_service_date, Number(s.interval_months))
    remainingDays = Math.round(
      (new Date(`${dueIso}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) /
        DAY_MS,
    )
  }

  let status: ScheduleStatus['status'] = 'ok'
  if (
    (kmDue && remainingKm != null && remainingKm <= 0) ||
    (monthDue && remainingDays != null && remainingDays <= 0)
  ) {
    status = 'overdue'
  } else if (
    (kmDue && remainingKm != null && remainingKm <= thresholdKm) ||
    (monthDue && remainingDays != null && remainingDays <= APPROACHING_DAYS)
  ) {
    status = 'approaching'
  }

  const dueBits: string[] = []
  if (kmDue) {
    const dueOdo = Number(s.last_service_odometer) + Number(s.interval_km)
    dueBits.push(`at ${dueOdo} km`)
  }
  if (monthDue && s.last_service_date) {
    dueBits.push(`on ${addMonthsISO(s.last_service_date, Number(s.interval_months))}`)
  }

  return { status, remainingKm, remainingDays, dueLabel: dueBits.join(' / ') }
}

/* ------------------------------------------------------------------ */
/* P4 profitability engine — §6: cash vs economic profit, per-KM KPIs. */
/* ------------------------------------------------------------------ */

/**
 * Net income of one record. Classified rows (gross_amount set) are
 * gross − commission + bonuses + tips + other; legacy rows fall back to
 * `amount` and are never reinterpreted.
 */
export function effectiveIncome(r: IncomeRecord): number {
  if (r.gross_amount == null) return Number(r.amount)
  const n = (v: number | null) => (v == null ? 0 : Number(v))
  return n(r.gross_amount) - n(r.commission) + n(r.bonuses) + n(r.tips) + n(r.other_income)
}

/** Depreciation estimate per km; null when the vehicle has no estimate. */
export function depreciationPerKm(
  v: Pick<Vehicle, 'purchase_price' | 'expected_resale_value' | 'expected_lifetime_km'>,
): number | null {
  const value = Number(v.purchase_price)
  const resale = v.expected_resale_value
  const life = v.expected_lifetime_km
  if (resale == null || life == null || life <= 0 || value - resale <= 0) return null
  return (value - resale) / life
}

export interface ProfitabilityInput {
  fuel: FuelRecord[]
  maintenance: MaintenanceRecord[]
  expenses: { date: string; amount: number }[]
  income: IncomeRecord[]
  readings: OdometerReading[]
  vehicle: Pick<Vehicle, 'purchase_price' | 'expected_resale_value' | 'expected_lifetime_km'> | null
  from: string
  to: string
}

export interface Profitability {
  distanceKm: number | null
  netIncome: number
  /** Sum of legacy (unclassified) rows folded into netIncome */
  unclassifiedIncome: number
  fuelCost: number
  maintenanceCost: number
  otherCost: number
  /** Cash outflow: fuel + maintenance + manual expenses (no depreciation) */
  cashCost: number
  depreciationPerKm: number | null
  periodDepreciation: number | null
  /** True economic cost: cashCost + period depreciation */
  economicCost: number | null
  cashProfit: number
  economicProfit: number | null
  revenuePerKm: number | null
  cashCostPerKm: number | null
  /** True economic cost per km (the "true cost") */
  trueCostPerKm: number | null
  /** Revenue per km needed to break even (economic when known, else cash) */
  breakEvenPerKm: number | null
  economicProfitPerKm: number | null
}

export function computeProfitability(input: ProfitabilityInput): Profitability {
  const { fuel, maintenance, expenses, income, readings, vehicle, from, to } = input
  const inR = <T extends { date: string }>(r: T): boolean => inRange(r.date, from, to)

  const f = fuel.filter(inR)
  const m = maintenance.filter(inR)
  const e = expenses.filter(inR)
  const i = income.filter(inR)

  const fuelCost = f.reduce((s, r) => s + Number(r.total_amount), 0)
  const maintenanceCost = m.reduce((s, r) => s + Number(r.cost), 0)
  const otherCost = e.reduce((s, r) => s + Number(r.amount), 0)
  const cashCost = fuelCost + maintenanceCost + otherCost

  const legacy = i.filter((r) => r.gross_amount == null)
  const unclassifiedIncome = legacy.reduce((s, r) => s + Number(r.amount), 0)
  const netIncome = i.reduce((s, r) => s + effectiveIncome(r), 0)

  const depKm = vehicle ? depreciationPerKm(vehicle) : null
  const readingDist = distanceFromReadings(readings, from, to)
  const fuelDist = distanceDriven(fuel, from)
  const distanceKm = readingDist ?? (fuelDist > 0 ? fuelDist : null)

  const periodDepreciation =
    depKm != null && distanceKm != null ? depKm * distanceKm : null
  const economicCost = periodDepreciation != null ? cashCost + periodDepreciation : null
  const cashProfit = netIncome - cashCost
  const economicProfit = economicCost != null ? netIncome - economicCost : null

  const perKm = (n: number | null): number | null =>
    n != null && distanceKm != null ? n / distanceKm : null

  return {
    distanceKm,
    netIncome,
    unclassifiedIncome,
    fuelCost,
    maintenanceCost,
    otherCost,
    cashCost,
    depreciationPerKm: depKm,
    periodDepreciation,
    economicCost,
    cashProfit,
    economicProfit,
    revenuePerKm: perKm(netIncome),
    cashCostPerKm: perKm(cashCost),
    trueCostPerKm: perKm(economicCost ?? cashCost),
    breakEvenPerKm: perKm(economicCost ?? cashCost),
    economicProfitPerKm: perKm(economicProfit),
  }
}

/**
 * Consolidate per-vehicle results (multi-vehicle view). Per-KM metrics are
 * recomputed from the combined distance so nothing is double-counted.
 * `classified` is true only when every vehicle's income is classified.
 */
export function consolidateProfitability(parts: Profitability[]): Profitability {
  const sum = (k: 'netIncome' | 'unclassifiedIncome' | 'fuelCost' | 'maintenanceCost' | 'otherCost') =>
    parts.reduce((s, p) => s + p[k], 0)
  const cashCost = sum('fuelCost') + sum('maintenanceCost') + sum('otherCost')
  const netIncome = sum('netIncome')
  const unclassifiedIncome = sum('unclassifiedIncome')
  const distanceKm = parts.some((p) => p.distanceKm == null)
    ? null
    : parts.reduce((s, p) => s + (p.distanceKm ?? 0), 0) || null
  // Depreciation per km is only meaningful per vehicle; use a weighted sum
  // of period depreciation where every part had one.
  const allDep = parts.every((p) => p.periodDepreciation != null)
  const periodDepreciation = allDep
    ? parts.reduce((s, p) => s + (p.periodDepreciation ?? 0), 0)
    : null
  const economicCost = periodDepreciation != null ? cashCost + periodDepreciation : null
  const cashProfit = netIncome - cashCost
  const economicProfit = economicCost != null ? netIncome - economicCost : null
  const perKm = (n: number | null): number | null =>
    n != null && distanceKm != null && distanceKm > 0 ? n / distanceKm : null

  return {
    distanceKm,
    netIncome,
    unclassifiedIncome,
    fuelCost: sum('fuelCost'),
    maintenanceCost: sum('maintenanceCost'),
    otherCost: sum('otherCost'),
    cashCost,
    depreciationPerKm: null,
    periodDepreciation,
    economicCost,
    cashProfit,
    economicProfit,
    revenuePerKm: perKm(netIncome),
    cashCostPerKm: perKm(cashCost),
    trueCostPerKm: perKm(economicCost ?? cashCost),
    breakEvenPerKm: perKm(economicCost ?? cashCost),
    economicProfitPerKm: perKm(economicProfit),
  }
}
