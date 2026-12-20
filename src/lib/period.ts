import { useState, useEffect, useCallback } from 'react'
import { formatDate, todayISO } from './format'

export type PeriodPreset =
  | 'thisMonth'
  | 'lastMonth'
  | 'thisWeek'
  | 'thisYear'
  | 'allTime'
  | 'custom'

export interface PeriodRange {
  from: string
  to: string
  label: string
  preset: PeriodPreset
  customFrom?: string
  customTo?: string
}

const STORAGE_KEY = 'carlog.period'
const ALL_TIME_START = '0001-01-01'

const END_OF_DAY_HOUR = 23
const END_OF_DAY_MINUTE = 59
const END_OF_DAY_SECOND = 59
const END_OF_DAY_MS = 999
const MONDAY_OFFSET = -6
const WEEK_DAYS = 6
const LAST_MONTH = 11
const LAST_DAY = 31
const PAD_LENGTH: number = 2
const PAD_ZERO: string = '0'

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, END_OF_DAY_HOUR, END_OF_DAY_MINUTE, END_OF_DAY_SECOND, END_OF_DAY_MS)
}

function startOfWeek(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? MONDAY_OFFSET : 1)
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function endOfWeek(date: Date): Date {
  const d = startOfWeek(date)
  d.setDate(d.getDate() + WEEK_DAYS)
  d.setHours(END_OF_DAY_HOUR, END_OF_DAY_MINUTE, END_OF_DAY_SECOND, END_OF_DAY_MS)
  return d
}

function startOfYear(date: Date): Date {
  return new Date(date.getFullYear(), 0, 1)
}

function endOfYear(date: Date): Date {
  return new Date(date.getFullYear(), LAST_MONTH, LAST_DAY, END_OF_DAY_HOUR, END_OF_DAY_MINUTE, END_OF_DAY_SECOND, END_OF_DAY_MS)
}

function pad2(v: number): string {
  return String(v).padStart(PAD_LENGTH, PAD_ZERO)
}

function toISODate(date: Date): string {
  // local calendar date, not UTC (toISOString shifts back a day in +offset zones)
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

type Resolver = (today: Date, customFrom?: string, customTo?: string) => PeriodRange

const resolvers: Record<PeriodPreset, Resolver> = {
  thisMonth: (today, _cf, _ct) => {
    const start = startOfMonth(today)
    const end = endOfMonth(today)
    const from = toISODate(start)
    const to = toISODate(end)
    return { from, to, label: `${formatDate(from, false)} – ${formatDate(to, false)}`, preset: 'thisMonth' }
  },
  lastMonth: (today, _cf, _ct) => {
    const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    const start = startOfMonth(lastMonth)
    const end = endOfMonth(lastMonth)
    const from = toISODate(start)
    const to = toISODate(end)
    return { from, to, label: `${formatDate(from, false)} – ${formatDate(to, false)}`, preset: 'lastMonth' }
  },
  thisWeek: (today, _cf, _ct) => {
    const start = startOfWeek(today)
    const end = endOfWeek(today)
    const from = toISODate(start)
    const to = toISODate(end)
    return { from, to, label: `${formatDate(from, false)} – ${formatDate(to, false)}`, preset: 'thisWeek' }
  },
  thisYear: (today, _cf, _ct) => {
    const start = startOfYear(today)
    const end = endOfYear(today)
    const from = toISODate(start)
    const to = toISODate(end)
    return { from, to, label: `${formatDate(from, false)} – ${formatDate(to, false)}`, preset: 'thisYear' }
  },
  allTime: (today, _cf, _ct) => {
    const t = todayISO()
    return { from: ALL_TIME_START, to: t, label: 'All time', preset: 'allTime' }
  },
  custom: (today, customFrom, customTo) => {
    const t = todayISO()
    const from = customFrom ?? ALL_TIME_START
    const to = customTo ?? t
    return { from, to, label: `${formatDate(from, false)} – ${formatDate(to, false)}`, preset: 'custom', customFrom, customTo }
  },
}

export function resolvePeriod(preset: PeriodPreset, today = new Date(), customFrom?: string, customTo?: string): PeriodRange {
  const resolver = resolvers[preset]
  if (!resolver) return resolvers.thisMonth(today, customFrom, customTo)
  return resolver(today, customFrom, customTo)
}

function loadPersisted(): { preset: PeriodPreset; customFrom?: string; customTo?: string } | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed?.preset) return parsed
    return null
  } catch {
    return null
  }
}

function persist(preset: PeriodPreset, customFrom?: string, customTo?: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ preset, customFrom, customTo }))
  } catch {
    // ignore
  }
}

const EVENT_NAME = 'carlog:period-change'

function dispatchPeriodChange(range: PeriodRange) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: range }))
  }
}

function listenPeriodChange(cb: (range: PeriodRange) => void) {
  if (typeof window === 'undefined') return () => {}
  const listener = (e: Event) => cb((e as CustomEvent<PeriodRange>).detail)
  window.addEventListener(EVENT_NAME, listener)
  return () => window.removeEventListener(EVENT_NAME, listener)
}

export function usePeriod(): [
  PeriodRange,
  (preset: PeriodPreset, customFrom?: string, customTo?: string) => void
] {
  const persisted = loadPersisted()
  const initial = persisted ?? { preset: 'thisMonth' as PeriodPreset }
  const [range, setRange] = useState<PeriodRange>(() => resolvePeriod(initial.preset, new Date(), initial.customFrom, initial.customTo))

  useEffect(() => {
    const unsub = listenPeriodChange((newRange) => {
      setRange(newRange)
    })
    return unsub
  }, [])

  const setPeriod = useCallback((preset: PeriodPreset, customFrom?: string, customTo?: string) => {
    persist(preset, customFrom, customTo)
    const newRange = resolvePeriod(preset, new Date(), customFrom, customTo)
    setRange(newRange)
    dispatchPeriodChange(newRange)
  }, [])

  return [range, setPeriod]
}

export const PERIOD_PRESETS: { key: PeriodPreset; label: string }[] = [
  { key: 'thisMonth', label: 'This month' },
  { key: 'lastMonth', label: 'Last month' },
  { key: 'thisWeek', label: 'This week' },
  { key: 'thisYear', label: 'This year' },
  { key: 'allTime', label: 'All time' },
  { key: 'custom', label: 'Custom range' },
]