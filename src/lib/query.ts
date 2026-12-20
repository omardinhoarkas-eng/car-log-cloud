import { supabase } from './supabase'
import type {
  DriverShift,
  ExpenseBudget,
  ExpenseRecord,
  FuelRecord,
  IncomeRecord,
  MaintenanceRecord,
  MaintenanceSchedule,
  OdometerReading,
  UserSettings,
  Vehicle,
} from './types'

// All queries are scoped server-side by Supabase RLS (user_id = auth.uid()).
// The client never passes user_id; it's injected from the JWT.

const norm = (n: unknown): number => {
  const v = typeof n === 'string' ? parseFloat(n) : (n as number)
  return Number.isFinite(v) ? (v as number) : 0
}

function numMap<T extends Record<string, unknown>>(
  row: T,
  fields: (keyof T)[],
): T {
  return fields.reduce(
    (acc, f) => ({ ...acc, [f]: norm(acc[f]) as T[typeof f] }),
    { ...row },
  ) as T
}

const PAGE_SIZE = 1000

// PostgREST caps a range-less request at 1000 rows, so pages are walked until one comes back short.
// Recursion instead of a loop keeps each page a fresh request with no shared cursor state.
async function fetchPage<T>(
  table: string,
  order: string,
  ascending: boolean,
  vehicleId: string | undefined,
  from: number,
  acc: T[],
): Promise<T[]> {
  if (!supabase) return acc
  let q = supabase
    .from(table)
    .select('*')
    .order(order, { ascending })
    .range(from, from + PAGE_SIZE - 1)
  if (vehicleId) q = q.eq('vehicle_id', vehicleId)
  const { data, error } = await q
  if (error) throw error
  const rows = (data ?? []) as T[]
  if (rows.length < PAGE_SIZE) return [...acc, ...rows]
  return fetchPage(table, order, ascending, vehicleId, from + PAGE_SIZE, acc.concat(rows))
}

async function fetchAll<T>(
  table: string,
  order: string,
  ascending = true,
  vehicleId?: string,
): Promise<T[]> {
  return fetchPage(table, order, ascending, vehicleId, 0, [])
}

export const queries = {
  async vehicles(): Promise<Vehicle[]> {
    if (!supabase) return []
    const { data, error } = await supabase.from('vehicles').select('*')
    if (error) throw error
    return (data ?? []).map((v) =>
      numMap(
        v as Record<string, unknown>,
        ['purchase_price', 'current_odometer', 'initial_odometer', 'expected_resale_value', 'expected_lifetime_km'],
      ) as unknown as Vehicle,
    )
  },

  async fuel(vehicleId?: string): Promise<FuelRecord[]> {
    if (!supabase) return []
    const rows = await fetchAll<Record<string, unknown>>('fuel_records', 'date', true, vehicleId)
    return rows.map((r) =>
      numMap(r, ['odometer', 'quantity_l', 'price_per_litre', 'total_amount']) as unknown as FuelRecord,
    )
  },

  async maintenanceSchedules(vehicleId?: string): Promise<MaintenanceSchedule[]> {
    if (!supabase) return []
    const rows = await fetchAll<Record<string, unknown>>('maintenance_schedules', 'category', true, vehicleId)
    return rows.map((r) =>
      numMap(r, ['interval_km', 'interval_months', 'last_service_odometer']) as unknown as MaintenanceSchedule,
    )
  },

  async maintenanceRecords(vehicleId?: string): Promise<MaintenanceRecord[]> {
    if (!supabase) return []
    const rows = await fetchAll<Record<string, unknown>>('maintenance_records', 'date', true, vehicleId)
    return rows.map((r) =>
      numMap(r, ['odometer', 'cost']) as unknown as MaintenanceRecord,
    )
  },

  async expenses(vehicleId?: string): Promise<ExpenseRecord[]> {
    if (!supabase) return []
    const rows = await fetchAll<Record<string, unknown>>('expense_records', 'date', true, vehicleId)
    return rows.map((r) => numMap(r, ['amount']) as unknown as ExpenseRecord)
  },

  async budgets(): Promise<ExpenseBudget[]> {
    if (!supabase) return []
    const { data, error } = await supabase.from('expense_budgets').select('*')
    if (error) throw error
    return (data ?? []).map((r) => numMap(r as Record<string, unknown>, ['amount']) as unknown as ExpenseBudget)
  },

  async income(vehicleId?: string): Promise<IncomeRecord[]> {
    if (!supabase) return []
    const rows = await fetchAll<Record<string, unknown>>('income_records', 'date', true, vehicleId)
    return rows.map((r) =>
      numMap(r, [
        'amount',
        'gross_amount',
        'commission',
        'bonuses',
        'tips',
        'other_income',
      ]) as unknown as IncomeRecord,
    )
  },

  async odometerReadings(vehicleId?: string): Promise<OdometerReading[]> {
    if (!supabase) return []
    const rows = await fetchAll<Record<string, unknown>>('odometer_readings', 'recorded_at', true, vehicleId)
    return rows.map((r) => numMap(r, ['reading']) as unknown as OdometerReading)
  },

  async driverShifts(vehicleId?: string): Promise<DriverShift[]> {
    if (!supabase) return []
    const rows = await fetchAll<Record<string, unknown>>('driver_shifts', 'started_at', false, vehicleId)
    return rows.map((r) =>
      numMap(r, ['start_odometer', 'end_odometer']) as unknown as DriverShift,
    )
  },

  async settings(): Promise<UserSettings | null> {
    if (!supabase) return null
    const { data, error } = await supabase.from('user_settings').select('*').limit(1)
    if (error) throw error
    const row = (data ?? [])[0]
    if (!row) return null
    return numMap(row as Record<string, unknown>, ['reminder_threshold_km']) as unknown as UserSettings
  },

  // ---------- writes ----------
  async insert(table: string, row: Record<string, unknown>): Promise<unknown> {
    if (!supabase) return null
    const { data, error } = await supabase.from(table).insert(row).select()
    if (error) throw error
    return data?.[0]
  },

  async update(table: string, id: string, patch: Record<string, unknown>): Promise<unknown> {
    if (!supabase) return null
    const { data, error } = await supabase.from(table).update(patch).eq('id', id).select()
    if (error) throw error
    return data?.[0]
  },

  async upsertBudget(category: string, amount: number): Promise<void> {
    if (!supabase) return
    const { error } = await supabase
      .from('expense_budgets')
      .upsert({ category, amount, period: 'monthly' }, { onConflict: 'user_id,category' })
    if (error) throw error
  },

  async updateSettings(patch: Partial<UserSettings>): Promise<void> {
    if (!supabase) return
    const { error } = await supabase.from('user_settings').update(patch)
    if (error) throw error
  },

  async delete(table: string, id: string): Promise<void> {
    if (!supabase) return
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) throw error
  },
}
