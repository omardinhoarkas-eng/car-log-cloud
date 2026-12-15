import * as XLSX from 'xlsx'
import { requireSupabase } from './supabase'
import type {
  Vehicle,
  FuelRecord,
  MaintenanceSchedule,
  MaintenanceRecord,
  ExpenseRecord,
  ExpenseBudget,
  IncomeRecord,
  UserSettings,
} from './types'

/**
 * RFC 4180-compliant CSV builder, UTF-8 with BOM so Excel opens it correctly.
 * - Fields containing comma, quote, CR or LF are quoted.
 * - Embedded quotes are doubled ("").
 * - Records end with CRLF.
 */
export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined): string => {
    const s = v == null ? '' : String(v)
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [headers.map(esc).join(',')]
  for (const row of rows) lines.push(row.map(esc).join(','))
  return `${lines.join('\r\n')}\r\n`
}

/** Prepend the UTF-8 BOM so Excel/Numbers detect the encoding. */
export function withBom(csv: string): string {
  return `﻿${csv}`
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export interface SheetSpec {
  entity: string // e.g. "Fuel Records" — used for the Excel sheet name
  headers: string[]
  rows: (string | number | null | undefined)[][]
}

export function downloadCsv(spec: SheetSpec): void {
  const csv = withBom(toCsv(spec.headers, spec.rows))
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `${stamp()}_${entitySlug(spec.entity)}.csv`)
}

export function downloadXlsx(spec: SheetSpec): void {
  const ws = XLSX.utils.aoa_to_sheet([spec.headers, ...spec.rows])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, spec.entity.slice(0, 31) || 'Sheet1')
  XLSX.writeFile(wb, `${stamp()}_${entitySlug(spec.entity)}.xlsx`)
}

async function fetchAllData() {
  const client = requireSupabase()
  const {
    data: { user },
  } = await client.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const [vehicles, fuel, schedules, serviceHistory, expenses, budgets, income, settings] = await Promise.all([
    client.from('vehicles').select('*').eq('user_id', user.id),
    client.from('fuel_records').select('*').eq('user_id', user.id),
    client.from('maintenance_schedules').select('*').eq('user_id', user.id),
    client.from('maintenance_records').select('*').eq('user_id', user.id),
    client.from('expense_records').select('*').eq('user_id', user.id),
    client.from('expense_budgets').select('*').eq('user_id', user.id),
    client.from('income_records').select('*').eq('user_id', user.id),
    client.from('user_settings').select('*').eq('user_id', user.id).limit(1),
  ])

  return {
    vehicles: (vehicles.data ?? []) as Vehicle[],
    fuel: (fuel.data ?? []) as FuelRecord[],
    schedules: (schedules.data ?? []) as MaintenanceSchedule[],
    serviceHistory: (serviceHistory.data ?? []) as MaintenanceRecord[],
    expenses: (expenses.data ?? []) as ExpenseRecord[],
    budgets: (budgets.data ?? []) as ExpenseBudget[],
    income: (income.data ?? []) as IncomeRecord[],
    settings: (settings.data ?? [])[0] as UserSettings | null,
  }
}

function vehicleRows(v: Vehicle[]): (string | number | null | undefined)[][] {
  return v.map((r) => [
    r.id,
    r.name,
    r.plate,
    r.make,
    r.model,
    r.year ?? '',
    r.color,
    r.purchase_price,
    r.purchase_date ?? '',
    r.current_odometer,
    r.notes ?? '',
    r.created_at,
  ])
}
function fuelRows(f: FuelRecord[]): (string | number | null | undefined)[][] {
  return f.map((r) => [
    r.id,
    r.vehicle_id,
    r.date,
    r.odometer,
    r.quantity_l,
    r.price_per_litre,
    r.total_amount,
    r.full_tank ? 'yes' : 'no',
    r.fuel_type ?? '',
    r.station ?? '',
    r.notes ?? '',
    r.created_at,
  ])
}
function scheduleRows(s: MaintenanceSchedule[]): (string | number | null | undefined)[][] {
  return s.map((r) => [
    r.id,
    r.vehicle_id,
    r.category,
    r.interval_km,
    r.interval_months,
    r.last_service_odometer,
    r.last_service_date ?? '',
    r.enabled ? 'yes' : 'no',
    r.notes ?? '',
    r.created_at,
  ])
}
function serviceRows(m: MaintenanceRecord[]): (string | number | null | undefined)[][] {
  return m.map((r) => [
    r.id,
    r.vehicle_id,
    r.date,
    r.odometer,
    r.category,
    r.description ?? '',
    r.cost,
    r.provider ?? '',
    r.notes ?? '',
    r.created_at,
  ])
}
function expenseRows(e: ExpenseRecord[]): (string | number | null | undefined)[][] {
  return e.map((r) => [
    r.id,
    r.vehicle_id,
    r.date,
    r.category,
    r.description ?? '',
    r.provider ?? '',
    r.notes ?? '',
    r.amount,
    r.created_at,
  ])
}
function budgetRows(b: ExpenseBudget[]): (string | number | null | undefined)[][] {
  return b.map((r) => [
    r.id,
    r.vehicle_id ?? '',
    r.category,
    r.amount,
    r.period,
    r.created_at,
  ])
}
function incomeRows(i: IncomeRecord[]): (string | number | null | undefined)[][] {
  return i.map((r) => [
    r.id,
    r.vehicle_id,
    r.date,
    r.source,
    r.description ?? '',
    r.notes ?? '',
    r.amount,
    r.created_at,
  ])
}
function settingsRows(s: UserSettings | null): (string | number | null | undefined)[][] {
  if (!s) return []
  return [
    [
      s.user_id,
      s.currency,
      s.distance_unit,
      s.notifications_enabled ? 'yes' : 'no',
      s.browser_notifications ? 'yes' : 'no',
      s.reminder_threshold_km,
      s.created_at,
    ],
  ]
}

export async function exportAllData(): Promise<void> {
  const data = await fetchAllData()

  downloadCsv({
    entity: 'Vehicles',
    headers: ['id', 'name', 'plate', 'make', 'model', 'year', 'color', 'purchase_price', 'purchase_date', 'current_odometer', 'notes', 'created_at'],
    rows: vehicleRows(data.vehicles),
  })
  downloadCsv({
    entity: 'Fuel Records',
    headers: ['id', 'vehicle_id', 'date', 'odometer', 'quantity_l', 'price_per_litre', 'total_amount', 'full_tank', 'fuel_type', 'station', 'notes', 'created_at'],
    rows: fuelRows(data.fuel),
  })
  downloadCsv({
    entity: 'Maintenance Schedules',
    headers: ['id', 'vehicle_id', 'category', 'interval_km', 'interval_months', 'last_service_odometer', 'last_service_date', 'enabled', 'notes', 'created_at'],
    rows: scheduleRows(data.schedules),
  })
  downloadCsv({
    entity: 'Service History',
    headers: ['id', 'vehicle_id', 'date', 'odometer', 'category', 'description', 'cost', 'provider', 'notes', 'created_at'],
    rows: serviceRows(data.serviceHistory),
  })
  downloadCsv({
    entity: 'Expenses',
    headers: ['id', 'vehicle_id', 'date', 'category', 'description', 'provider', 'notes', 'amount', 'created_at'],
    rows: expenseRows(data.expenses),
  })
  downloadCsv({
    entity: 'Budgets',
    headers: ['id', 'vehicle_id', 'category', 'amount', 'period', 'created_at'],
    rows: budgetRows(data.budgets),
  })
  downloadCsv({
    entity: 'Income',
    headers: ['id', 'vehicle_id', 'date', 'source', 'description', 'notes', 'amount', 'created_at'],
    rows: incomeRows(data.income),
  })
  if (data.settings) {
    downloadCsv({
      entity: 'Settings',
      headers: ['user_id', 'currency', 'distance_unit', 'notifications_enabled', 'browser_notifications', 'reminder_threshold_km', 'created_at'],
      rows: settingsRows(data.settings),
    })
  }
}

function stamp(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function entitySlug(entity: string): string {
  return entity.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}
