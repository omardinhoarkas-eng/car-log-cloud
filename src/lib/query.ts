import { supabase } from './supabase'
import type {
  ExpenseBudget,
  ExpenseRecord,
  FuelRecord,
  IncomeRecord,
  MaintenanceRecord,
  MaintenanceSchedule,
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
  const out = { ...row }
  for (const f of fields) out[f] = norm(out[f]) as T[typeof f]
  return out
}

export const queries = {
  async vehicles(): Promise<Vehicle[]> {
    if (!supabase) return []
    const { data, error } = await supabase.from('vehicles').select('*')
    if (error) throw error
    return (data ?? []).map((v) =>
      numMap(v as Record<string, unknown>, ['purchase_price', 'current_odometer', 'initial_odometer']) as unknown as Vehicle,
    )
  },

  async fuel(vehicleId?: string): Promise<FuelRecord[]> {
    if (!supabase) return []
    let q = supabase.from('fuel_records').select('*').order('date')
    if (vehicleId) q = q.eq('vehicle_id', vehicleId)
    const { data, error } = await q
    if (error) throw error
    return (data ?? []).map((r) =>
      numMap(r as Record<string, unknown>, ['odometer', 'quantity_l', 'price_per_litre', 'total_amount']) as unknown as FuelRecord,
    )
  },

  async maintenanceSchedules(vehicleId?: string): Promise<MaintenanceSchedule[]> {
    if (!supabase) return []
    let q = supabase.from('maintenance_schedules').select('*').order('category')
    if (vehicleId) q = q.eq('vehicle_id', vehicleId)
    const { data, error } = await q
    if (error) throw error
    return (data ?? []).map((r) =>
      numMap(r as Record<string, unknown>, ['interval_km', 'interval_months', 'last_service_odometer']) as unknown as MaintenanceSchedule,
    )
  },

  async maintenanceRecords(vehicleId?: string): Promise<MaintenanceRecord[]> {
    if (!supabase) return []
    let q = supabase.from('maintenance_records').select('*').order('date')
    if (vehicleId) q = q.eq('vehicle_id', vehicleId)
    const { data, error } = await q
    if (error) throw error
    return (data ?? []).map((r) =>
      numMap(r as Record<string, unknown>, ['odometer', 'cost']) as unknown as MaintenanceRecord,
    )
  },

  async expenses(vehicleId?: string): Promise<ExpenseRecord[]> {
    if (!supabase) return []
    let q = supabase.from('expense_records').select('*').order('date')
    if (vehicleId) q = q.eq('vehicle_id', vehicleId)
    const { data, error } = await q
    if (error) throw error
    return (data ?? []).map((r) => numMap(r as Record<string, unknown>, ['amount']) as unknown as ExpenseRecord)
  },

  async budgets(): Promise<ExpenseBudget[]> {
    if (!supabase) return []
    const { data, error } = await supabase.from('expense_budgets').select('*')
    if (error) throw error
    return (data ?? []).map((r) => numMap(r as Record<string, unknown>, ['amount']) as unknown as ExpenseBudget)
  },

  async income(vehicleId?: string): Promise<IncomeRecord[]> {
    if (!supabase) return []
    let q = supabase.from('income_records').select('*').order('date')
    if (vehicleId) q = q.eq('vehicle_id', vehicleId)
    const { data, error } = await q
    if (error) throw error
    return (data ?? []).map((r) => numMap(r as Record<string, unknown>, ['amount']) as unknown as IncomeRecord)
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
