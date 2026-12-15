import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Bell, Clock, X } from 'lucide-react'
import { useData } from '../context/data'
import { useI18n } from '../context/i18n'
import { scheduleStatus } from '../lib/calc'
import { maintenanceLabel } from '../lib/catalog'
import { clsx } from 'clsx'

/** §5: native notifications are deduped per schedule id per page load. */
const notifiedThisLoad = new Set<string>()

export function ReminderBanner() {
  const { t } = useI18n()
  const { activeVehicle, schedulesFor, settings } = useData()
  const [dismissed, setDismissed] = useState<string[]>([])

  const alerts = useMemo(() => {
    if (!activeVehicle) return []
    const threshold = Number(settings?.reminder_threshold_km) > 0 ? Number(settings?.reminder_threshold_km) : 500
    const odo = Number(activeVehicle.current_odometer) || 0
    return schedulesFor(activeVehicle.id)
      .filter((s) => s.enabled)
      .map((s) => ({ s, st: scheduleStatus(s, odo, threshold) }))
      .filter(({ st }) => st.status !== 'ok')
      .sort((a, b) => {
        if (a.st.status !== b.st.status) return a.st.status === 'overdue' ? -1 : 1
        const ak = a.st.remainingKm ?? Number.POSITIVE_INFINITY
        const bk = b.st.remainingKm ?? Number.POSITIVE_INFINITY
        return ak - bk
      })
      .filter(({ s }) => !dismissed.includes(s.id))
  }, [activeVehicle, schedulesFor, settings, dismissed])

  // Fire native browser notifications when enabled + permission granted.
  useEffect(() => {
    if (!settings?.browser_notifications || !('Notification' in window)) return
    if (Notification.permission !== 'granted') {
      if (Notification.permission === 'default') {
        void Notification.requestPermission().catch(() => {
          /* ignore */
        })
      }
      return
    }
    for (const { s, st } of alerts) {
      if (notifiedThisLoad.has(s.id)) continue
      if (!activeVehicle) continue
      notifiedThisLoad.add(s.id)
      try {
        const title =
          st.status === 'overdue'
            ? `${maintenanceLabel(s.category)} ${t('is overdue')}`
            : `${maintenanceLabel(s.category)} ${t('is due soon')}`
        const body = `${activeVehicle.name}: ${st.dueLabel}`
        new Notification(title, { body })
      } catch {
        /* e.g. requires a service worker on Android — banner still shows */
      }
    }
  }, [alerts, activeVehicle, settings?.browser_notifications])

  if (alerts.length === 0) return null

  return (
    <div className="no-print mb-4 space-y-2">
      {alerts.map(({ s, st }) => (
        <div
          key={s.id}
          className={clsx(
            'flex items-center gap-3 rounded-xl border px-4 py-3 text-sm',
            st.status === 'overdue'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200',
          )}
        >
          {st.status === 'overdue' ? (
            <AlertTriangle className="size-4 shrink-0" />
          ) : (
            <Clock className="size-4 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <span className="font-medium">{maintenanceLabel(s.category)}</span>
            <span className="text-zinc-600 dark:text-zinc-300">
              {' '}
              — {st.status === 'overdue' ? t('overdue') : t('approaching')}, {t('due')} {st.dueLabel || t('soon')}
            </span>
          </div>
          <button
            onClick={() => setDismissed((xs) => [...xs, s.id])}
            aria-label={t('Dismiss')}
            className="shrink-0 rounded p-1 opacity-60 transition hover:bg-white/50 hover:opacity-100 dark:hover:bg-zinc-800"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
      {settings?.notifications_enabled === false ? null : (
        <p className="flex items-center gap-1.5 px-1 text-[11px] text-zinc-400 dark:text-zinc-500">
          <Bell className="size-3" />
          {`${alerts.length} ${alerts.length > 1 ? t('reminders') : t('reminder')} ${t('for your active vehicle')}`}
        </p>
      )}
    </div>
  )
}
