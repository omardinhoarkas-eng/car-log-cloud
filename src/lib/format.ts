// Currency/date/unit formatting. Intl-based so it follows the user's
// selected currency code and system locale.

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
      maximumFractionDigits: opts?.compact ? 1 : 2,
      notation: opts?.compact ? 'compact' : 'standard',
    }).format(n)
  } catch {
    // Unknown ISO code — fall back to a plain number with the code appended.
    return `${new Intl.NumberFormat(undefined, {
      maximumFractionDigits: 2,
    }).format(n)} ${currency}`
  }
}

export function formatNumber(
  n: number,
  opts?: { digits?: number; compact?: boolean },
): string {
  if (!Number.isFinite(n)) return '—'
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: opts?.digits ?? 2,
    notation: opts?.compact ? 'compact' : 'standard',
  }).format(n)
}

export function formatDate(iso: string, withYear = true): string {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat(undefined, {
    day: '2-digit',
    month: 'short',
    ...(withYear ? { year: 'numeric' } : {}),
  }).format(d)
}

export function todayISO(): string {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10)
}

export function addMonthsISO(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00`)
  const y = d.getFullYear()
  const m = d.getMonth()
  const target = y * 12 + m + months
  const ny = Math.floor(target / 12)
  const nm = target - ny * 12
  // Clamp day-of-month so e.g. Jan 31 + 1 month -> Feb 28/29.
  const lastDay = new Date(ny, nm + 1, 0).getDate()
  const nd = Math.min(d.getDate(), lastDay)
  return new Date(ny, nm, nd).toISOString().slice(0, 10)
}

export function unitLabel(unit: 'km' | 'mi'): string {
  return unit === 'km' ? 'km' : 'mi'
}

/** Display a distance in the user's preferred unit (data is stored in km). */
export function displayDistance(km: number, unit: 'km' | 'mi'): string {
  const v = unit === 'mi' ? km * 0.621371 : km
  return `${formatNumber(v, { digits: 0 })} ${unitLabel(unit)}`
}

export function toLocalFileDate(iso: string): string {
  // yyyy-mm-dd for filename stamps
  return iso.slice(0, 10)
}
