import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Clock,
  Edit2,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react'
import { useData } from '../context/data'
import { useI18n } from '../context/i18n'
import { useToast } from '../components/ui'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ExportButtons,
  Field,
  Input,
  Kpi,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Textarea,
  Toggle,
} from '../components/ui'
import { scheduleStatus } from '../lib/calc'
import { MAINTENANCE_CATEGORIES, maintenanceLabel } from '../lib/catalog'
import { downloadCsv, downloadXlsx } from '../lib/exporters'
import { displayDistance, formatDate, formatCurrency, formatNumber, todayISO, unitLabel } from '../lib/format'
import type { MaintenanceCategory, MaintenanceRecord, MaintenanceSchedule } from '../lib/types'

type SubTab = 'schedules' | 'history'

// Constants for magic numbers
const DEFAULT_REMINDER_THRESHOLD_KM = 500

export function MaintenancePage({ onGoToVehicle }: { onGoToVehicle: () => void }) {
  const {
    activeVehicle,
    settings,
    loading,
    schedulesFor,
    serviceHistoryFor,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    addServiceRecord,
    updateServiceRecord,
    deleteServiceRecord,
  } = useData()
  const { toast } = useToast()
  const { t } = useI18n()

  const currency = settings?.currency ?? 'EGP'
  const unit = settings?.distance_unit ?? 'km'
  const thresholdKm = Number(settings?.reminder_threshold_km) > 0 ? Number(settings?.reminder_threshold_km) : DEFAULT_REMINDER_THRESHOLD_KM

  const [tab, setTab] = useState<SubTab>('schedules')

  // Modals state
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false)
  const [editingSchedule, setEditingSchedule] = useState<MaintenanceSchedule | null>(null)
  const [deletingScheduleId, setDeletingScheduleId] = useState<string | null>(null)

  const [historyModalOpen, setHistoryModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<MaintenanceRecord | null>(null)
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null)

  const [busy, setBusy] = useState(false)

  // Schedule form state
  const [schCategory, setSchCategory] = useState<MaintenanceCategory>('oil_change')
  const [schIntervalKm, setSchIntervalKm] = useState('10000')
  const [schIntervalMonths, setSchIntervalMonths] = useState('12')
  const [schLastOdo, setSchLastOdo] = useState('')
  const [schLastDate, setSchLastDate] = useState('')
  const [schEnabled, setSchEnabled] = useState(true)
  const [schNotes, setSchNotes] = useState('')

  // History record form state
  const [recDate, setRecDate] = useState(todayISO())
  const [recOdo, setRecOdo] = useState('')
  const [recCategory, setRecCategory] = useState<MaintenanceCategory>('oil_change')
  const [recDescription, setRecDescription] = useState('')
  const [recCost, setRecCost] = useState('')
  const [recProvider, setRecProvider] = useState('')
  const [recNotes, setRecNotes] = useState('')
  const [recNextKm, setRecNextKm] = useState('')
  const [updateSchLastService, setUpdateSchLastService] = useState(true)

  const vehicleId = activeVehicle?.id ?? ''
  const schedules = useMemo(() => schedulesFor(vehicleId), [schedulesFor, vehicleId])
  const history = useMemo(() => serviceHistoryFor(vehicleId), [serviceHistoryFor, vehicleId])

  const historyDesc = useMemo(() => {
    return history.slice().sort((a, b) => {
      const dateA = a.date ?? '';
      const dateB = b.date ?? '';
      return dateB.localeCompare(dateA);
    })
  }, [history])

  const curOdo = Number(activeVehicle?.current_odometer ?? 0)

  // Computed status per schedule
  const schedulesWithStatus = useMemo(() => {
    return schedules.map((s) => {
      const st = scheduleStatus(s, curOdo, thresholdKm)
      return { schedule: s, ...st }
    })
  }, [schedules, curOdo, thresholdKm])

  const counts = useMemo(() => {
    let overdue = 0
    let approaching = 0
    let ok = 0
    schedulesWithStatus.forEach((item) => {
      if (!item.schedule.enabled) return
      if (item.status === 'overdue') overdue++
      else if (item.status === 'approaching') approaching++
      else ok++
    })
    const totalCost = history.reduce((sum, r) => sum + Number(r.cost), 0)
    return { overdue, approaching, ok, totalCost, totalRecords: history.length }
  }, [schedulesWithStatus, history])

  // Helper to determine schedule badge tone
  const getScheduleBadgeTone = (enabled: boolean, status: string): 'neutral' | 'pos' | 'warn' | 'neg' | 'accent' => {
    if (!enabled) return 'neutral'
    if (status === 'overdue') return 'neg'
    if (status === 'approaching') return 'warn'
    return 'pos'
  }

  // Helper to get schedule status label
  const getScheduleStatusLabel = (enabled: boolean, status: string): string => {
    if (!enabled) return t('Disabled')
    return status.toUpperCase()
  }

  // --- Schedule actions ---
  const openAddSchedule = () => {
    setEditingSchedule(null)
    setSchCategory('oil_change')
    setSchIntervalKm('10000')
    setSchIntervalMonths('12')
    setSchLastOdo(String(curOdo))
    setSchLastDate(todayISO())
    setSchEnabled(true)
    setSchNotes('')
    setScheduleModalOpen(true)
  }

  const openEditSchedule = (s: MaintenanceSchedule) => {
    setEditingSchedule(s)
    setSchCategory(s.category)
    setSchIntervalKm(String(s.interval_km))
    setSchIntervalMonths(String(s.interval_months))
    setSchLastOdo(String(s.last_service_odometer))
    setSchLastDate(s.last_service_date || '')
    setSchEnabled(s.enabled)
    setSchNotes(s.notes || '')
    setScheduleModalOpen(true)
  }

  const handleScheduleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeVehicle) return
    setBusy(true)

    const payload = {
      vehicle_id: activeVehicle.id,
      category: schCategory,
      interval_km: parseFloat(schIntervalKm) || 0,
      interval_months: parseFloat(schIntervalMonths) || 0,
      last_service_odometer: parseFloat(schLastOdo) || 0,
      last_service_date: schLastDate.trim() || null,
      enabled: schEnabled,
      notes: schNotes.trim() || '',
    }

    let res
    if (editingSchedule) {
      res = await updateSchedule(editingSchedule.id, payload)
    } else {
      res = await addSchedule(payload)
    }

    setBusy(false)
    if (res.ok) {
      toast(editingSchedule ? t('Schedule updated') : t('Schedule created'))
      setScheduleModalOpen(false)
    } else {
      toast(res.error, 'error')
    }
  }

  const handleToggleSchedule = async (s: MaintenanceSchedule) => {
    const res = await updateSchedule(s.id, { enabled: !s.enabled })
    if (res.ok) {
      toast(s.enabled ? t('Schedule disabled') : t('Schedule enabled'), 'info')
    } else {
      toast(res.error, 'error')
    }
  }

  const handleDeleteSchedule = async () => {
    if (!deletingScheduleId) return
    setBusy(true)
    const res = await deleteSchedule(deletingScheduleId)
    setBusy(false)
    if (res.ok) {
      toast(t('Schedule deleted'))
      setDeletingScheduleId(null)
    } else {
      toast(res.error, 'error')
    }
  }

  // --- History actions ---
  // Pre-fill "next service in km" from the matching schedule when the
  // category changes while adding a new record.
  const handleRecCategoryChange = (v: MaintenanceCategory) => {
    setRecCategory(v)
    if (!editingRecord) {
      const match = schedules.find((s) => s.category === v)
      setRecNextKm(match && match.interval_km > 0 ? String(match.interval_km) : '')
    }
  }

  const openAddHistory = () => {
    setEditingRecord(null)
    setRecDate(todayISO())
    setRecOdo(String(curOdo))
    setRecCategory('oil_change')
    setRecDescription('')
    setRecCost('')
    setRecProvider('')
    setRecNotes('')
    setRecNextKm('')
    setUpdateSchLastService(true)
    setHistoryModalOpen(true)
  }

  const openEditHistory = (r: MaintenanceRecord) => {
    setEditingRecord(r)
    setRecDate(r.date)
    setRecOdo(String(r.odometer))
    setRecCategory(r.category)
    setRecDescription(r.description || '')
    setRecCost(String(r.cost))
    setRecProvider(r.provider || '')
    setRecNotes(r.notes || '')
    setRecNextKm('')
    setUpdateSchLastService(false)
    setHistoryModalOpen(true)
  }

  const handleHistorySubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeVehicle) return
    setBusy(true)

    const costNum = parseFloat(recCost) || 0
    const odoNum = parseFloat(recOdo) || 0

    const payload = {
      vehicle_id: activeVehicle.id,
      date: recDate,
      odometer: odoNum,
      category: recCategory,
      description: recDescription.trim() || '',
      cost: costNum,
      provider: recProvider.trim() || '',
      notes: recNotes.trim() || '',
    }

    let res
    if (editingRecord) {
      res = await updateServiceRecord(editingRecord.id, payload)
    } else {
      res = await addServiceRecord(payload)
      // Auto-update last service info on matching schedule if toggled
      const nextKm = parseFloat(recNextKm)
      const hasNextKm = Number.isFinite(nextKm) && nextKm > 0
      if (res.ok && updateSchLastService) {
        const matchingSchedule = schedules.find((s) => s.category === recCategory)
        if (matchingSchedule) {
          void updateSchedule(matchingSchedule.id, {
            last_service_odometer: odoNum,
            last_service_date: recDate,
            ...(hasNextKm ? { interval_km: nextKm } : {}),
          })
        } else if (hasNextKm) {
          // No schedule yet for this category — create one so the
          // next-service reminder shows up.
          void addSchedule({
            vehicle_id: activeVehicle.id,
            category: recCategory,
            interval_km: nextKm,
            interval_months: 0,
            last_service_odometer: odoNum,
            last_service_date: recDate,
            enabled: true,
            notes: '',
          })
        }
      }
    }

    setBusy(false)
    if (res.ok) {
      toast(editingRecord ? t('Service record updated') : t('Service record added'))
      setHistoryModalOpen(false)
    } else {
      toast(res.error, 'error')
    }
  }

  const handleDeleteHistory = async () => {
    if (!deletingRecordId) return
    setBusy(true)
    const res = await deleteServiceRecord(deletingRecordId)
    setBusy(false)
    if (res.ok) {
      toast(t('Service record deleted'))
      setDeletingRecordId(null)
    } else {
      toast(res.error, 'error')
    }
  }

  // Export Specs
  const historyExportSpec = useMemo(() => {
    return {
      entity: 'Maintenance History',
      headers: [
        'Date',
        `Odometer (${unitLabel(unit)})`,
        'Category',
        'Description',
        `Cost (${currency})`,
        'Provider',
        'Notes',
      ],
      rows: historyDesc.map((r) => [
        r.date,
        r.odometer,
        maintenanceLabel(r.category),
        r.description || '',
        r.cost,
        r.provider || '',
        r.notes || '',
      ]),
    }
  }, [historyDesc, unit, currency])

  const schedulesExportSpec = useMemo(() => {
    return {
      entity: 'Maintenance Schedules',
      headers: [
        'Category',
        'Interval (km)',
        'Interval (months)',
        'Last Service Odometer',
        'Last Service Date',
        'Status',
        'Due Info',
        'Enabled',
      ],
      rows: schedulesWithStatus.map((item) => [
        maintenanceLabel(item.schedule.category),
        item.schedule.interval_km,
        item.schedule.interval_months,
        item.schedule.last_service_odometer,
        item.schedule.last_service_date || '',
        item.schedule.enabled ? item.status.toUpperCase() : 'DISABLED',
        item.dueLabel,
        item.schedule.enabled ? 'Yes' : 'No',
      ]),
    }
  }, [schedulesWithStatus])

  if (!activeVehicle) {
    return (
      <>
        <PageHeader title={t('Maintenance')} subtitle={t('Schedules, reminders and service history')} />
        <EmptyState
          icon={Car}
          title={t('No vehicle selected')}
          description={t('Add or select a vehicle to manage maintenance schedules and history.')}
          action={
            <Button onClick={onGoToVehicle}>
              <Plus className="size-4" /> {t('Add your first vehicle')}
            </Button>
          }
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={t('Maintenance')}
        subtitle={`Schedules and service logs for ${activeVehicle.name}`}
        actions={
          <>
            {tab === 'history' ? (
              <ExportButtons
                hasRows={history.length > 0}
                entity="Maintenance History"
                onCsv={() => downloadCsv(historyExportSpec)}
                onXlsx={() => downloadXlsx(historyExportSpec)}
              />
            ) : (
              <ExportButtons
                hasRows={schedules.length > 0}
                entity="Maintenance Schedules"
                onCsv={() => downloadCsv(schedulesExportSpec)}
                onXlsx={() => downloadXlsx(schedulesExportSpec)}
              />
            )}
            {tab === 'schedules' ? (
              <Button onClick={openAddSchedule}>
                <Plus className="size-4" /> {t('Add Schedule')}
              </Button>
            ) : (
              <Button onClick={openAddHistory}>
                <Plus className="size-4" /> {t('Log Service')}
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label={t('Total maintenance cost')}
          value={formatCurrency(counts.totalCost, currency)}
          sub={`${counts.totalRecords} ${t('service logs total')}`}
          icon={Wrench}
          tone="warn"
        />
        <Kpi
          label={t('Overdue items')}
          value={formatNumber(counts.overdue)}
          sub={t('Requires immediate attention')}
          icon={AlertTriangle}
          tone={counts.overdue > 0 ? 'neg' : 'neutral'}
        />
        <Kpi
          label={t('Approaching items')}
          value={formatNumber(counts.approaching)}
          sub={`Within ${thresholdKm} ${unitLabel(unit)} / 30 days`}
          icon={Clock}
          tone={counts.approaching > 0 ? 'warn' : 'neutral'}
        />
        <Kpi
          label={t('Active schedules')}
          value={formatNumber(schedules.filter((s) => s.enabled).length)}
          sub={`${t('Out of')} ${schedules.length} ${t('total schedules')}`}
          icon={CheckCircle2}
          tone="pos"
        />
      </div>

      <div className="mt-4 flex items-center justify-between border-b border-hair pb-3">
        <Tabs
          tabs={[
            { key: 'schedules', label: `${t('Schedules & Reminders')} (${schedules.length})` },
            { key: 'history', label: `${t('Service History')} (${history.length})` },
          ]}
          value={tab}
          onChange={(k) => setTab(k as SubTab)}
        />
      </div>

      {loading && (
        <Card className="mt-4">
          <div className="py-6 text-center text-sm text-faint">{t('Loading maintenance data…')}</div>
        </Card>
      )}
      {!loading && tab === 'schedules' && schedules.length === 0 && (
        <EmptyState
          className="mt-4"
          icon={Wrench}
          title={t('No maintenance schedules yet')}
          description={t('Set up recurring reminders for oil changes, filters, tires, and inspections.')}
          action={
            <Button onClick={openAddSchedule}>
              <Plus className="size-4" /> {t('Add maintenance schedule')}
            </Button>
          }
        />
      )}
      {!loading && tab === 'schedules' && schedules.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {schedulesWithStatus.map(({ schedule: s, status, dueLabel, remainingKm, remainingDays }) => {
            const tone = getScheduleBadgeTone(s.enabled, status)
            const statusLabel = getScheduleStatusLabel(s.enabled, status)

              return (
                <Card
                  key={s.id}
                  className={`flex flex-col justify-between ${
                    !s.enabled ? 'opacity-60' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex size-8 items-center justify-center rounded-lg bg-surfaceDark text-faint dark:bg-surfaceLight dark:text-faint">
                          <Wrench className="size-4" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-sm text-text">
                            {maintenanceLabel(s.category)}
                          </h3>
                          <div className="text-xs text-faint">
                            {t('Every')} {formatNumber(s.interval_km)} {unitLabel(unit)} / {s.interval_months}m
                          </div>
                        </div>
                      </div>

                      <Badge tone={tone}>
                        {statusLabel}
                      </Badge>
                    </div>

                    <div className="mt-3 space-y-1 text-xs text-faint">
                      <div>
                        <span className="font-medium text-textSecondary">{t('Last serviced:')}</span>{' '}
                        {s.last_service_odometer ? displayDistance(s.last_service_odometer, unit) : '—'}{' '}
                        {s.last_service_date ? `(${formatDate(s.last_service_date)})` : ''}
                      </div>
                      {s.enabled ? (
                        <div className="font-medium text-text">
                          <span className="text-faint font-normal">{t('Due:')}</span> {dueLabel}
                          {remainingKm !== null && remainingKm != null
                            ? (() => {
                                const kmMap: Record<string, ReactNode> = {
                                  overdue: <span className="ms-1 text-neg font-semibold">
                                    ({Math.abs(remainingKm)} {unitLabel(unit)} {t('overdue')})
                                  </span>,
                                  remaining: <span className="ms-1 text-faint">
                                    ({remainingKm} {unitLabel(unit)} {t('remaining')})
                                  </span>,
                                }
                                return remainingKm <= 0 ? kmMap.overdue
                                  : kmMap.remaining
                              })()
                            : null}
                          {remainingDays !== null && remainingDays != null
                            ? (() => {
                              const daysMap: Record<string, ReactNode> = {
                                overdue: <span className="ms-1 text-neg font-semibold">
                                  ({Math.abs(remainingDays)} {t('days overdue')})
                                </span>,
                                remaining: <span className="ms-1 text-faint">
                                  ({remainingDays} {t('days remaining')})
                                </span>,
                              }
                              return remainingDays <= 0 ? daysMap.overdue
                                : daysMap.remaining
                            })()
                            : null}
                        </div>
                      ) : null}
                      {s.notes ? (
                        <p className="mt-1 text-[11px] text-faint italic">{s.notes}</p>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-hair pt-2.5">
                    <label className="flex items-center gap-2 text-xs text-faint cursor-pointer">
                      <input
                        type="checkbox"
                        checked={s.enabled}
                        onChange={() => handleToggleSchedule(s)}
                        className="size-3.5 rounded border-hair text-accent focus:ring-accent/30"
                      />
                      {t('Enabled')}
                    </label>

                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditSchedule(s)}
                        title={t('Edit schedule')}
                      >
                        <Edit2 className="size-3.5 text-faint" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeletingScheduleId(s.id)}
                        title={t('Delete schedule')}
                      >
                        <Trash2 className="size-3.5 text-neg" />
                      </Button>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      {!loading && tab === 'history' && (
        /* History tab */
        history.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon={Wrench}
            title={t('No service records logged')}
            description={t('Log completed oil changes, repairs, and service checks.')}
            action={
              <Button onClick={openAddHistory}>
                <Plus className="size-4" /> {t('Log service history')}
              </Button>
            }
          />
        ) : (
          <Card className="mt-4 overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-hair bg-surface text-xs font-semibold uppercase tracking-wider text-faint">
                  <tr>
                    <th className="px-4 py-3">{t('Date')}</th>
                    <th className="px-4 py-3">{t('Odometer')}</th>
                    <th className="px-4 py-3">{t('Category')}</th>
                    <th className="px-4 py-3">{t('Description')}</th>
                    <th className="px-4 py-3">{t('Cost')}</th>
                    <th className="px-4 py-3">{t('Provider')}</th>
                    <th className="px-4 py-3 text-right">{t('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hair">
                  {historyDesc.map((r) => (
                    <tr
                      key={r.id}
                      className="hover:bg-surfaceDark/50 dark:hover:bg-surfaceLight/50 transition-colors"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-text">
                        {formatDate(r.date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums text-textSecondary">
                        {displayDistance(r.odometer, unit)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-text">
                        <Badge tone="accent">{maintenanceLabel(r.category)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-faint max-w-xs truncate">
                        {r.description || '—'}
                        {r.notes ? (
                          <div className="text-[11px] text-faint italic truncate">{r.notes}</div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-text">
                        {formatCurrency(r.cost, currency)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-faint">
                        {r.provider || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditHistory(r)}
                            title={t('Edit record')}
                          >
                            <Edit2 className="size-3.5 text-faint" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingRecordId(r.id)}
                            title={t('Delete record')}
                          >
                            <Trash2 className="size-3.5 text-neg" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      )}
      {/* Schedule Modal Add/Edit */}
      <Modal
        open={scheduleModalOpen}
        onClose={() => setScheduleModalOpen(false)}
        title={editingSchedule ? t('Edit Maintenance Schedule') : t('New Maintenance Schedule')}
      >
        <form onSubmit={handleScheduleSubmit} className="space-y-3">
          <Field label={t('Category')}>
            <Select
              value={schCategory}
              onChange={(e) => setSchCategory(e.target.value as MaintenanceCategory)}
            >
              {MAINTENANCE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={`Interval (${unitLabel(unit)})`}>
              <Input
                type="number"
                required
                min={0}
                value={schIntervalKm}
                onChange={(e) => setSchIntervalKm(e.target.value)}
                placeholder="10000"
              />
            </Field>
            <Field label={t('Interval (Months)')}>
              <Input
                type="number"
                required
                min={0}
                value={schIntervalMonths}
                onChange={(e) => setSchIntervalMonths(e.target.value)}
                placeholder="12"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={`Last Service Odometer (${unitLabel(unit)})`}>
              <Input
                type="number"
                min={0}
                value={schLastOdo}
                onChange={(e) => setSchLastOdo(e.target.value)}
                placeholder="140000"
              />
            </Field>
            <Field label={t('Last Service Date')}>
              <Input
                type="date"
                value={schLastDate}
                onChange={(e) => setSchLastDate(e.target.value)}
              />
            </Field>
          </div>

          <Toggle
            label={t('Enable Reminder')}
            description={t('Notify when this service is approaching or overdue')}
            checked={schEnabled}
            onChange={setSchEnabled}
          />

          <Field label={t('Notes (Optional)')}>
            <Textarea
              value={schNotes}
              onChange={(e) => setSchNotes(e.target.value)}
              placeholder={t('e.g. Recommended oil spec 5W-30')}
              className="min-h-16 text-xs"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setScheduleModalOpen(false)}
              disabled={busy}
            >
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={busy}>
              {editingSchedule ? t('Save Schedule') : t('Create Schedule')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* History Modal Add/Edit */}
      <Modal
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title={editingRecord ? t('Edit Service Record') : t('Log Maintenance Service')}
      >
        <form onSubmit={handleHistorySubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Date')}>
              <Input
                type="date"
                required
                value={recDate}
                onChange={(e) => setRecDate(e.target.value)}
              />
            </Field>
            <Field label={`${t('Odometer')} (${unitLabel(unit)})`}>
              <Input
                type="number"
                required
                min={0}
                value={recOdo}
                onChange={(e) => setRecOdo(e.target.value)}
                placeholder="145000"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Category')}>
              <Select
                value={recCategory}
                onChange={(e) => handleRecCategoryChange(e.target.value as MaintenanceCategory)}
              >
                {MAINTENANCE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={`${t('Cost')} (${currency})`}>
              <Input
                type="number"
                required
                min={0}
                step="any"
                value={recCost}
                onChange={(e) => setRecCost(e.target.value)}
                placeholder="1200"
              />
            </Field>
          </div>

          {!editingRecord ? (
            <Field
              label={`${t('Next service in')} (${unitLabel(unit)}) (Optional)`}
              hint={t('Ask the mechanic / confirm the recommended interval, so a reminder is scheduled automatically.')}
            >
              <Input
                type="number"
                min={0}
                value={recNextKm}
                onChange={(e) => setRecNextKm(e.target.value)}
                placeholder={t('e.g. 10000')}
              />
            </Field>
          ) : null}

          <Field label={t('Description / Service details')}>
            <Input
              value={recDescription}
              onChange={(e) => setRecDescription(e.target.value)}
              placeholder={t('e.g. Synthetic oil filter change + fluids check')}
            />
          </Field>

          <Field label={t('Service Provider / Mechanic (Optional)')}>
            <Input
              value={recProvider}
              onChange={(e) => setRecProvider(e.target.value)}
              placeholder={t('e.g. Bosch Service Center')}
            />
          </Field>

          {!editingRecord ? (
            <label className="flex items-center gap-2 cursor-pointer select-none text-xs text-zinc-700 dark:text-zinc-300 font-medium">
              <input
                type="checkbox"
                checked={updateSchLastService}
                onChange={(e) => setUpdateSchLastService(e.target.checked)}
                className="size-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
              />
              {t("Update matching schedule's last service odometer and date")}
            </label>
          ) : null}

          <Field label={t('Notes (Optional)')}>
            <Textarea
              value={recNotes}
              onChange={(e) => setRecNotes(e.target.value)}
              placeholder={t('Part numbers, warranty info...')}
              className="min-h-16 text-xs"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setHistoryModalOpen(false)}
              disabled={busy}
            >
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={busy}>
              {editingRecord ? t('Save Record') : t('Log Service')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Dialogs */}
      <ConfirmDialog
        open={Boolean(deletingScheduleId)}
        onClose={() => setDeletingScheduleId(null)}
        onConfirm={handleDeleteSchedule}
        loading={busy}
        title={t('Delete Schedule')}
        body={t('Are you sure you want to delete this maintenance schedule?')}
      />

      <ConfirmDialog
        open={Boolean(deletingRecordId)}
        onClose={() => setDeletingRecordId(null)}
        onConfirm={handleDeleteHistory}
        loading={busy}
        title={t('Delete Service Record')}
        body={t('Are you sure you want to delete this service record?')}
      />
    </>
  )
}




