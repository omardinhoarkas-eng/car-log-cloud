import type {
  ExpenseCategory,
  IncomeSource,
  MaintenanceCategory,
} from './types'

export const MAINTENANCE_CATEGORIES: {
  value: MaintenanceCategory
  label: string
}[] = [
  { value: 'oil_change', label: 'Oil change' },
  { value: 'oil_filter', label: 'Oil filter' },
  { value: 'air_filter', label: 'Air filter' },
  { value: 'cabin_filter', label: 'Cabin filter' },
  { value: 'fuel_filter', label: 'Fuel filter' },
  { value: 'spark_plugs', label: 'Spark plugs' },
  { value: 'brake_pads', label: 'Brake pads' },
  { value: 'brake_fluid', label: 'Brake fluid' },
  { value: 'coolant', label: 'Coolant' },
  { value: 'transmission_oil', label: 'Transmission oil' },
  { value: 'gearbox_service', label: 'Gearbox service' },
  { value: 'battery', label: 'Battery' },
  { value: 'tires', label: 'Tires' },
  { value: 'wheel_alignment', label: 'Wheel alignment' },
  { value: 'timing_belt', label: 'Timing belt' },
  { value: 'general_inspection', label: 'General inspection' },
  { value: 'custom', label: 'Custom' },
]

export function maintenanceLabel(c: MaintenanceCategory): string {
  const hit = MAINTENANCE_CATEGORIES.find((x) => x.value === c)
  return hit?.label ?? c
}

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'parking', label: 'Parking' },
  { value: 'tolls', label: 'Tolls' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'insurance', label: 'Insurance' },
  { value: 'registration', label: 'Registration' },
  { value: 'repairs', label: 'Repairs' },
  { value: 'tires', label: 'Tires' },
  { value: 'other', label: 'Other' },
]

export function expenseLabel(c: ExpenseCategory): string {
  const hit = EXPENSE_CATEGORIES.find((x) => x.value === c)
  return hit?.label ?? c
}

export const INCOME_SOURCES: { value: IncomeSource; label: string }[] = [
  { value: 'uber', label: 'Uber' },
  { value: 'indrive', label: 'InDrive' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'delivery', label: 'Delivery' },
  { value: 'other', label: 'Other' },
]

export function incomeLabel(s: IncomeSource): string {
  const hit = INCOME_SOURCES.find((x) => x.value === s)
  return hit?.label ?? s
}

export const FUEL_TYPES = [
  'petrol',
  'diesel',
  'cng',
  'electric',
  'other',
] as const

export const CURRENCIES = [
  { code: 'EGP', label: 'Egyptian Pound (EGP)' },
  { code: 'USD', label: 'US Dollar (USD)' },
  { code: 'EUR', label: 'Euro (EUR)' },
  { code: 'GBP', label: 'Pound Sterling (GBP)' },
  { code: 'SAR', label: 'Saudi Riyal (SAR)' },
  { code: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'KWD', label: 'Kuwaiti Dinar (KWD)' },
  { code: 'QAR', label: 'Qatari Riyal (QAR)' },
  { code: 'OMR', label: 'Omani Rial (OMR)' },
  { code: 'JOD', label: 'Jordanian Dinar (JOD)' },
  { code: 'TRY', label: 'Turkish Lira (TRY)' },
  { code: 'INR', label: 'Indian Rupee (INR)' },
  { code: 'CNY', label: 'Chinese Yuan (CNY)' },
  { code: 'JPY', label: 'Japanese Yen (JPY)' },
  { code: 'CHF', label: 'Swiss Franc (CHF)' },
  { code: 'CAD', label: 'Canadian Dollar (CAD)' },
  { code: 'AUD', label: 'Australian Dollar (AUD)' },
  { code: 'ZAR', label: 'South African Rand (ZAR)' },
]
