// Currency/date/unit formatting. Intl-based so it follows the user's
// selected currency code and system locale.

const FRACTION_DIGITS_DEFAULT = 2
const ISO_DATE_LEN = 10 // "yyyy-mm-dd"
const MS_PER_MIN = 60000
const MONTHS_PER_YEAR = 12
const DAY_MS = 86400000
const KM_PER_MILE = 0.621371

export function formatCurrency(
  n: number,
  currency: string,
  opts?: { compact?: boolean },
): string {
  if (!Number.isFinite(n)) return '—'
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      currencyDisplay: 'symbol',
      maximumFractionDigits: opts?.compact ? 1 : FRACTION_DIGITS_DEFAULT,
      notation: opts?.compact ? 'compact' : 'standard',
    }).format(n)
  } catch {
    // Unknown ISO code — fall back to a plain number with the code appended.
    return `${new Intl.NumberFormat(undefined, {
      maximumFractionDigits: FRACTION_DIGITS_DEFAULT,
    }).format(n)} ${currency}`
  }
}

export function formatNumber(
  n: number,
  opts?: { digits?: number; compact?: boolean },
): string {
  if (!Number.isFinite(n)) return '—'
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: opts?.digits ?? FRACTION_DIGITS_DEFAULT,
    notation: opts?.compact ? 'compact' : 'standard',
  }).format(n)
}

export function formatDate(iso: string, withYear = true): string {
  const d = new Date(iso.length === ISO_DATE_LEN ? `${iso}T00:00:00` : iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  }).format(d)
}

export function todayISO(): string {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * MS_PER_MIN)
    .toISOString()
    .slice(0, ISO_DATE_LEN)
}

export function addMonthsISO(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00`)
  const y = d.getFullYear()
  const m = d.getMonth()
  const target = y * MONTHS_PER_YEAR + m + months
  const ny = Math.floor(target / MONTHS_PER_YEAR)
  const nm = target - ny * MONTHS_PER_YEAR
  // Clamp day-of-month so e.g. Jan 31 + 1 month -> Feb 28/29.
  const lastDay = new Date(ny, nm + 1, 0).getDate()
  const nd = Math.min(d.getDate(), lastDay)
  // UTC midnight so tz offset can't shift the date (matches todayISO).
  return new Date(Date.UTC(ny, nm, nd)).toISOString().slice(0, ISO_DATE_LEN)
}

export function addDaysISO(iso: string, days: number): string {
  // UTC-midnight arithmetic so tz offsets never shift the date.
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, ISO_DATE_LEN)
}

export function unitLabel(unit: 'km' | 'mi'): string {
  return unit === 'km' ? 'km' : 'mi'
}

/** Display a distance in the user's preferred unit (data is stored in km). */
export function displayDistance(km: number, unit: 'km' | 'mi'): string {
  const v = unit === 'mi' ? km * KM_PER_MILE : km
  return `${formatNumber(v, { digits: 0 })} ${unitLabel(unit)}`
}

export function toLocalFileDate(iso: string): string {
  // yyyy-mm-dd for filename stamps
  return iso.slice(0, ISO_DATE_LEN)
}
