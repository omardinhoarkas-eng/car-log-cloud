import { useState, type ReactNode } from 'react'
import {
  BarChart3,
  Car,
  CreditCard,
  Fuel,
  Languages,
  LayoutDashboard,
  LogOut,
  Moon,
  MoreHorizontal,
  Plus,
  Receipt,
  Settings,
  Sparkles,
  Sun,
  Wallet,
  Wrench,
  X,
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
  { key: 'profitability', label: 'Profitability', icon: Wallet },
  { key: 'chat', label: 'Chat', icon: Sparkles },
  { key: 'vehicles', label: 'Vehicles', icon: Car },
  { key: 'settings', label: 'Settings', icon: Settings },
]

/* 5-tab bottom nav on mobile; "More" opens a sheet with the rest */
const TABS: NavItem[] = [NAV[0], NAV[1], NAV[4], NAV[5], NAV[6]]
const MORE: NavItem[] = [NAV[2], NAV[3], NAV[7], NAV[8], NAV[9]]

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
  const [moreOpen, setMoreOpen] = useState(false)

  const unit = settings?.distance_unit ?? 'km'

  const signOutNow = async () => {
    await signOut()
    toast(t('Signed out'), 'info')
  }

  const go = (v: View) => {
    setMoreOpen(false)
    onView(v)
  }

  const moreActive = MORE.some((m) => m.key === view)

  const vehicleSelect = (cls: string) =>
    vehicles.length === 0 ? (
      <button
        onClick={onAddVehicle}
        className={clsx('flex items-center gap-1.5 rounded-pill border border-dashed border-hair text-xs text-muted transition hover:border-accent hover:text-accent', cls)}
      >
        <Plus className="size-3.5" /> {t('Add your first vehicle')}
      </button>
    ) : (
      <select
        value={activeVehicle?.id ?? ''}
        onChange={(e) => setActiveVehicleId(e.target.value || null)}
        aria-label={t('Active vehicle')}
        className={cls}
      >
        {vehicles.map((v) => (
          <option key={v.id} value={v.id}>
            {v.name}
            {v.plate ? ` · ${v.plate}` : ''}
          </option>
        ))}
      </select>
    )

  return (
    <div className="min-h-dvh bg-bg">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 start-0 z-30 hidden w-60 flex-col border-e border-hair bg-surface md:flex">
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
          <div className="flex size-9 items-center justify-center rounded-lg bg-ink text-bg">
            <Car className="size-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-ink">Car Log</div>
            <div className="text-[10px] uppercase tracking-wider text-faint">Cloud</div>
          </div>
        </div>

        {/* Active vehicle picker */}
        <div className="px-4 pb-3">
          <label className="mb-1 block px-1 text-[10px] font-semibold uppercase tracking-wider text-faint">
            {t('Active vehicle')}
          </label>
          {vehicleSelect(
            'w-full cursor-pointer rounded-pill border border-hair bg-surface px-3 py-2 text-xs text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent',
          )}
          {activeVehicle ? (
            <div className="mt-1.5 px-1 text-[10px] tabular-nums text-faint">
              {displayDistance(Number(activeVehicle.current_odometer), unit)}{' '}
              {unitLabel(unit)} {t('total')}
            </div>
          ) : null}
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-3" aria-label={t('Main')}>
          {NAV.map((n) => {
            const active = view === n.key
            return (
              <button
                key={n.key}
                onClick={() => onView(n.key)}
                aria-current={active ? 'page' : undefined}
                className={clsx(
                  'flex min-h-11 w-full items-center gap-2.5 rounded-pill px-3 text-sm transition',
                  active
                    ? 'bg-surface2 font-bold text-ink'
                    : 'font-medium text-muted hover:bg-surface2',
                )}
              >
                <n.icon className="size-4" aria-hidden />
                {t(n.label)}
              </button>
            )
          })}
        </nav>

        <div className="flex items-center gap-1 border-t border-hair p-3">
          <button
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            title={t('Language')}
            aria-label={t('Language')}
            className="flex size-9 items-center justify-center rounded-pill text-muted transition hover:bg-surface2 focus-visible:ring-2 focus-visible:ring-accent outline-none"
          >
            <Languages className="size-4" />
          </button>
          <button
            onClick={toggle}
            title={theme === 'dark' ? t('Switch to light') : t('Switch to dark')}
            aria-label={theme === 'dark' ? t('Switch to light') : t('Switch to dark')}
            className="flex size-9 items-center justify-center rounded-pill text-muted transition hover:bg-surface2 focus-visible:ring-2 focus-visible:ring-accent outline-none"
          >
            {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
          <button
            onClick={signOutNow}
            title={t('Sign out')}
            aria-label={t('Sign out')}
            className="flex size-9 items-center justify-center rounded-pill text-muted transition hover:bg-surface2 focus-visible:ring-2 focus-visible:ring-accent outline-none"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-hair bg-bg/90 px-5 py-3 backdrop-blur md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ink text-bg">
            <Car className="size-4" />
          </div>
          <span className="truncate text-sm font-bold text-ink">Car Log</span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <div className="min-w-0 max-w-44">
            {vehicleSelect('w-full cursor-pointer truncate rounded-pill border border-hair bg-surface px-2.5 py-1.5 text-xs text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent')}
          </div>
          <button
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            aria-label={t('Language')}
            className="flex size-9 shrink-0 items-center justify-center rounded-pill text-muted outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Languages className="size-4" />
          </button>
          <button
            onClick={toggle}
            aria-label={theme === 'dark' ? t('Switch to light') : t('Switch to dark')}
            className="flex size-9 shrink-0 items-center justify-center rounded-pill text-muted outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
        </div>
      </header>

      <main className="md:ps-60">
        <div className="mx-auto max-w-6xl px-5 py-5 md:py-8">
          <ReminderBanner />
          {children}
        </div>
      </main>

      {/* Mobile "More" sheet */}
      {moreOpen ? (
        <div className="no-print fixed inset-0 z-40 md:hidden" role="dialog" aria-modal aria-label={t('More')}>
          <button
            className="absolute inset-0 bg-ink/40"
            onClick={() => setMoreOpen(false)}
            aria-label={t('Close')}
          />
          <div className="absolute inset-x-0 bottom-0 rounded-t-card bg-surface p-5 pb-2 shadow-2xl animate-slide-up">
            <div className="mx-auto mb-3 size-1.5 rounded-full bg-hair" aria-hidden />
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-ink">{t('More')}</span>
              <button
                onClick={() => setMoreOpen(false)}
                aria-label={t('Close')}
                className="flex size-9 items-center justify-center rounded-pill text-muted outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="size-4" />
              </button>
            </div>
            {vehicles.length > 0 ? (
              <div className="mb-2">
                {vehicleSelect('w-full cursor-pointer rounded-pill border border-hair bg-surface px-3 py-2 text-xs text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent')}
              </div>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              {MORE.map((n) => {
                const active = view === n.key
                return (
                  <button
                    key={n.key}
                    onClick={() => go(n.key)}
                    className={clsx(
                      'flex min-h-11 items-center gap-2.5 rounded-pill px-3.5 text-sm transition',
                      active ? 'bg-surface2 font-bold text-ink' : 'border border-hair font-medium text-muted',
                    )}
                  >
                    <n.icon className="size-4" aria-hidden />
                    {t(n.label)}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile bottom nav: 5 tabs */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-hair bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label={t('Main')}
      >
        {TABS.map((n) => {
          const active = view === n.key
          return (
            <button
              key={n.key}
              onClick={() => go(n.key)}
              aria-current={active ? 'page' : undefined}
              className={clsx(
                'relative flex min-h-[52px] flex-col items-center gap-0.5 pb-1.5 pt-2 text-[10px] transition',
                active ? 'font-bold text-ink' : 'font-medium text-muted',
              )}
            >
              {active ? <span className="absolute inset-x-6 top-0 h-[3px] rounded-b bg-ink" aria-hidden /> : null}
              <n.icon className="size-5" aria-hidden />
              {t(n.label === 'Dashboard' ? 'Home' : n.label)}
            </button>
          )
        })}
        <button
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          className={clsx(
            'relative flex min-h-[52px] flex-col items-center gap-0.5 pb-1.5 pt-2 text-[10px] transition',
            moreActive || moreOpen ? 'font-bold text-ink' : 'font-medium text-muted',
          )}
        >
          {(moreActive || moreOpen) ? <span className="absolute inset-x-6 top-0 h-[3px] rounded-b bg-ink" aria-hidden /> : null}
          <MoreHorizontal className="size-5" aria-hidden />
          {t('More')}
        </button>
      </nav>

      {/* bottom padding so content clears the mobile nav */}
      <div className="h-20 md:hidden" />
    </div>
  )
}
