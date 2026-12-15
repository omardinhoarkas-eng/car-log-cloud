import type {
  FuelRecord,
  IncomeRecord,
  MaintenanceRecord,
  PeriodKey,
  ScheduleStatus,
} from './types'
import { addMonthsISO, todayISO } from './format'

/**
 * §6 business rules — single source of truth. Dashboard, Income and Reports
 * all use these helpers; the distance driven is NEVER recomputed per page.
 */

const DAY_MS = 86400000

export function periodStartIso(period: PeriodKey, today = todayISO()): string {
  switch (period) {
    case '1m':
      return addMonthsISO(today, -1)
    case '3m':
      return addMonthsISO(today, -3)
    case '6m':
      return addMonthsISO(today, -6)
    case '1y':
      return addMonthsISO(today, -12)
    case 'all':
      return '0001-01-01'
  }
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

/**
 * Distance driven for the period: max(odometer) − min(odometer) across the
 * period's fuel records; 0 when fewer than 2 records.
 */
export function distanceDriven(fuel: FuelRecord[], from: string): number {
  const inP = fuel.filter((r) => inPeriod(r.date, from))
  if (inP.length < 2) return 0
  const oms = inP.map((r) => Number(r.odometer))
  return Math.max(...oms) - Math.min(...oms)
}

export function avgFuelConsumptionLpm(fuel: FuelRecord[], from: string): number | null {
  const inP = fuel
    .filter((r) => inPeriod(r.date, from))
    .filter((r) => Number(r.full_tank) && Number(r.quantity_l) > 0)
  // Consecutive full-tank refills: litres over km between the two fills.
  const sorted = [...inP].sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))
  const readings: { l: number; km: number }[] = []
  for (const r of sorted) readings.push({ l: Number(r.quantity_l), km: Number(r.odometer) })
  if (readings.length < 2) return null
  let litres = 0
  let km = 0
  for (let i = 1; i < readings.length; i++) {
    litres += readings[i].l
    const span = readings[i].km - readings[i - 1].km
    km += span > 0 ? span : 0
  }
  if (km <= 0) return null
  return (litres / km) * 100
}

/** Per-record computed full-tank consumption (l/100 km). */
export function recordConsumptionLpm(prev: FuelRecord | null, curr: FuelRecord): number | null {
  if (!prev || !Number(curr.full_tank)) return null
  const km = Number(curr.odometer) - Number(prev.odometer)
  if (km <= 0 || Number(curr.quantity_l) <= 0) return null
  return (Number(curr.quantity_l) / km) * 100
}

export function computeAggregates(
  fuel: FuelRecord[],
  maintenance: MaintenanceRecord[],
  expenses: { date: string; amount: number }[],
  income: IncomeRecord[],
  period: PeriodKey,
): PeriodAggregates {
  const from = periodStartIso(period)
  const f = fuel.filter((r) => inPeriod(r.date, from))
  const m = maintenance.filter((r) => inPeriod(r.date, from))
  const e = expenses.filter((r) => inPeriod(r.date, from))
  const i = income.filter((r) => inPeriod(r.date, from))

  const totalFuel = f.reduce((s, r) => s + Number(r.total_amount), 0)
  const totalMaintenance = m.reduce((s, r) => s + Number(r.cost), 0)
  const totalManualExpenses = e.reduce((s, r) => s + Number(r.amount), 0)
  const totalExpenses = totalFuel + totalMaintenance + totalManualExpenses
  const totalIncome = i.reduce((s, r) => s + Number(r.amount), 0)

  const netProfit = totalIncome - totalExpenses
  const profitMargin = totalIncome > 0 ? netProfit / totalIncome : null

  const dist = distanceDriven(f, from)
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
    avgFuelLpm: avgFuelConsumptionLpm(f, from),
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
    (monthDue && remainingDays != null && remainingDays <= 30)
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
