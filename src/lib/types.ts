// Domain types for Car Log. Numeric DB values come back as number via
// supabase-js (numeric → number); they are cast at the query boundary.

export type ID = string
export type DateStr = string // yyyy-mm-dd
export type CurrencyCode = string

export type DistanceUnit = 'km' | 'mi'

export interface Profile {
  id: ID
  full_name: string | null
  created_at: string
}

export interface UserSettings {
  user_id: ID
  currency: CurrencyCode
  distance_unit: DistanceUnit
  notifications_enabled: boolean
  browser_notifications: boolean
  reminder_threshold_km: number
  created_at: string
}

export interface Vehicle {
  id: ID
  user_id: ID
  name: string
  plate: string
  make: string
  model: string
  year: number | null
  color: string
  purchase_price: number
  purchase_date: DateStr | null
  initial_odometer: number
  current_odometer: number
  maintenance_schedules: MaintenanceSchedule[]
  notes: string
  created_at: string
  updated_at: string
}

export type FuelType = '' | 'petrol' | 'diesel' | 'cng' | 'electric' | 'other'

export interface FuelRecord {
  id: ID
  user_id: ID
  vehicle_id: ID
  date: DateStr
  odometer: number
  quantity_l: number
  price_per_litre: number
  total_amount: number
  full_tank: boolean
  fuel_type: string
  station: string
  notes: string
  created_at: string
}

export type MaintenanceCategory =
  | 'oil_change'
  | 'oil_filter'
  | 'air_filter'
  | 'cabin_filter'
  | 'fuel_filter'
  | 'spark_plugs'
  | 'brake_pads'
  | 'brake_fluid'
  | 'coolant'
  | 'transmission_oil'
  | 'gearbox_service'
  | 'battery'
  | 'tires'
  | 'wheel_alignment'
  | 'timing_belt'
  | 'general_inspection'
  | 'custom'

export interface MaintenanceSchedule {
  id: ID
  user_id: ID
  vehicle_id: ID
  category: MaintenanceCategory
  interval_km: number
  interval_months: number
  last_service_odometer: number
  last_service_date: DateStr | null
  enabled: boolean
  notes: string
  created_at: string
}

export interface MaintenanceRecord {
  id: ID
  user_id: ID
  vehicle_id: ID
  date: DateStr
  odometer: number
  category: MaintenanceCategory
  description: string
  cost: number
  provider: string
  notes: string
  created_at: string
}

export type ExpenseCategory =
  | 'parking'
  | 'tolls'
  | 'cleaning'
  | 'insurance'
  | 'registration'
  | 'repairs'
  | 'tires'
  | 'other'

export interface ExpenseRecord {
  id: ID
  user_id: ID
  vehicle_id: ID
  date: DateStr
  category: ExpenseCategory
  description: string
  amount: number
  provider: string
  notes: string
  created_at: string
}

export interface ExpenseBudget {
  id: ID
  user_id: ID
  vehicle_id?: ID
  category: ExpenseCategory
  amount: number
  period: string
  created_at: string
}

export type IncomeSource = 'uber' | 'indrive' | 'freelance' | 'delivery' | 'other'

export interface IncomeRecord {
  id: ID
  user_id: ID
  vehicle_id: ID
  date: DateStr
  source: IncomeSource
  description: string
  amount: number
  notes: string
  created_at: string
}

export type PeriodKey = '1m' | '3m' | '6m' | '1y' | 'all'

export type Theme = 'light' | 'dark'
export type View =
  | 'dashboard'
  | 'fuel'
  | 'maintenance'
  | 'expenses'
  | 'income'
  | 'reports'
  | 'chat'
  | 'vehicles'
  | 'settings'

export type MaintenanceStatus = 'ok' | 'approaching' | 'overdue'

export interface ScheduleStatus {
  status: MaintenanceStatus
  /** km until due; negative when the odometer condition is already past due */
  remainingKm: number | null
  /** days until due; negative when the date condition is already past due */
  remainingDays: number | null
  dueLabel: string
}
