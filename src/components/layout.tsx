import { type ReactNode } from 'react'
import {
  BarChart3,
  Car,
  CreditCard,
  Fuel,
  Languages,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  Receipt,
  Settings,
  Sun,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { clsx } from 'clsx'
import { ReminderBanner } from './Reminders'
import { useTheme } from '../context/theme'
import { useI18n } from '../context/i18n'
import { useAuth } from '../context/auth'
import { useData } from '../context/data'
import { useToast } from './ui'
import { displayDistance, unitLabel } from '../lib/format'
import type { View } from '../lib/types'

interface NavItem {
  key: View
  label: string
  icon: LucideIcon
}

const NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'fuel', label: 'Fuel', icon: Fuel },
  { key: 'maintenance', label: 'Maintenance', icon: Wrench },
  { key: 'expenses', label: 'Expenses', icon: CreditCard },
  { key: 'income', label: 'Income', icon: Receipt },
  { key: 'reports', label: 'Reports', icon: BarChart3 },
  { key: 'vehicles', label: 'Vehicles', icon: Car },
  { key: 'settings', label: 'Settings', icon: Settings },
]

export function Layout({
  view,
  onView,
  onAddVehicle,
  children,
}: {
  view: View
  onView: (v: View) => void
  onAddVehicle: () => void
  children: ReactNode
}) {
  const { theme, toggle } = useTheme()
  const { lang, setLang, t } = useI18n()
  const { signOut } = useAuth()
  const { vehicles, activeVehicle, setActiveVehicleId, settings } = useData()
  const { toast } = useToast()

  const unit = settings?.distance_unit ?? 'km'

  const signOutNow = async () => {
    await signOut()
    toast(t('Signed out'), 'info')
  }

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 start-0 z-30 hidden w-60 flex-col border-e border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 md:flex">
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
          <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/30">
            <Car className="size-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight">Car Log</div>
            <div className="text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Cloud
            </div>
          </div>
        </div>

        {/* Active vehicle picker */}
        <div className="px-4 pb-3">
          <label className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
            {t('Active vehicle')}
          </label>
          {vehicles.length === 0 ? (
            <button
              onClick={onAddVehicle}
              className="flex w-full items-center gap-2 rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-xs text-zinc-500 transition hover:border-indigo-400 hover:text-indigo-500 dark:border-zinc-700 dark:hover:border-indigo-500"
            >
              <Plus className="size-3.5" /> {t('Add your first vehicle')}
            </button>
          ) : (
            <select
              value={activeVehicle?.id ?? ''}
              onChange={(e) => setActiveVehicleId(e.target.value || null)}
              className="field h-9 cursor-pointer text-xs"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                  {v.plate ? ` · ${v.plate}` : ''}
                </option>
              ))}
            </select>
          )}
          {activeVehicle ? (
            <div className="mt-1.5 px-1 text-[10px] tabular-nums text-zinc-400 dark:text-zinc-500">
              {displayDistance(Number(activeVehicle.current_odometer), unit)}{' '}
              {unitLabel(unit)} {t('total')}
            </div>
          ) : null}
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
          {NAV.map((n) => {
            const active = view === n.key
            return (
              <button
                key={n.key}
                onClick={() => onView(n.key)}
                className={clsx(
                  'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition',
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900',
                )}
              >
                <n.icon className="size-4" />
                {t(n.label)}
              </button>
            )
          })}
        </nav>

        <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
              title={t('Language')}
              className="flex size-9 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <Languages className="size-4" />
            </button>
            <button
              onClick={toggle}
              title={theme === 'dark' ? t('Switch to light') : t('Switch to dark')}
              className="flex size-9 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <button
              onClick={signOutNow}
              title={t('Sign out')}
              className="flex size-9 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90 md:hidden">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Car className="size-4" />
          </div>
          <span className="text-sm font-bold">Car Log</span>
        </div>
        {vehicles.length > 0 ? (
          <select
            value={activeVehicle?.id ?? ''}
            onChange={(e) => setActiveVehicleId(e.target.value || null)}
            className="field h-8 max-w-40 cursor-pointer text-xs"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        ) : (
          <button
            onClick={onAddVehicle}
            className="rounded-lg border border-dashed border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-500 dark:border-zinc-700"
          >
            {t('+ Vehicle')}
          </button>
        )}
      </header>

      <main className="md:ps-60">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 md:py-8">
          <ReminderBanner />
          {children}
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95 md:hidden">
        <div className="grid grid-cols-8">
          {NAV.map((n) => {
            const active = view === n.key
            return (
              <button
                key={n.key}
                onClick={() => onView(n.key)}
                aria-label={t(n.label)}
                className={clsx(
                  'flex flex-col items-center gap-0.5 py-2 text-[9px] font-medium transition',
                  active
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-zinc-400 dark:text-zinc-500',
                )}
              >
                <n.icon className="size-4.5" />
                {t(n.label)}
              </button>
            )
          })}
        </div>
      </nav>

      {/* bottom padding so content clears the mobile nav */}
      <div className="h-16 md:hidden" />
    </div>
  )
}
