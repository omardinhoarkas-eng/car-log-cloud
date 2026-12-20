import { useMemo, useState } from 'react'
import { Car, Ruler, Wallet, PiggyBank, AlertTriangle, Trash2 } from 'lucide-react'
import { useData } from '../context/data'
import { useI18n } from '../context/i18n'
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  Field,
  Input,
  Kpi,
  PageHeader,
  Select,
  Tabs,
  useToast,
} from '../components/ui'
import {
  computeProfitability,
  consolidateProfitability,
  previousPeriodRange,
  inRange,
} from '../lib/calc'
import {
  formatCurrency,
  formatNumber,
  formatDate,
  displayDistance,
  todayISO,
} from '../lib/format'
import { usePeriod, PERIOD_PRESETS } from '../lib/period'
import type { PeriodPreset, Vehicle } from '../lib/types'

const ZERO = 0
const UNAVAILABLE = '—'
const RECENT_LIMIT = 5

type Scope = 'active' | 'all'

function profitTone(n: number | null) {
  if (n == null) return 'neutral' as const
  if (n > ZERO) return 'pos' as const
  if (n < ZERO) return 'neg' as const
  return 'neutral' as const
}

function deltaArrow(change: number) {
  if (change > ZERO) return '▲'
  if (change < ZERO) return '▼'
  return '±'
}

export function LogEntry({ vehicles, unit }: { vehicles: Vehicle[]; unit: 'km' | 'mi' }) {
  const {
    activeVehicle,
    odometerReadings,
    driverShifts,
    addOdometerReading,
    deleteOdometerReading,
    addDriverShift,
    deleteDriverShift,
  } = useData()
  const { t } = useI18n()
  const { toast } = useToast()

  const defaultVehicleId = activeVehicle?.id ?? vehicles[0]?.id ?? ''

  // Odometer reading form
  const [readingVehicleId, setReadingVehicleId] = useState(defaultVehicleId)
  const [reading, setReading] = useState('')
  const [recordedAt, setRecordedAt] = useState(todayISO())
  const [savingReading, setSavingReading] = useState(false)

  // Driver shift form
  const [shiftVehicleId, setShiftVehicleId] = useState(defaultVehicleId)
  const [startedAt, setStartedAt] = useState('')
  const [endedAt, setEndedAt] = useState('')
  const [startOdometer, setStartOdometer] = useState('')
  const [endOdometer, setEndOdometer] = useState('')
  const [shiftNotes, setShiftNotes] = useState('')
  const [savingShift, setSavingShift] = useState(false)

  const recentReadings = [...odometerReadings].sort(
    (a, b) => b.recorded_at.localeCompare(a.recorded_at),
  ).slice(0, RECENT_LIMIT)
  const recentShifts = driverShifts.slice(0, RECENT_LIMIT)

  const vehicleName = (id: string | null) =>
    vehicles.find((v) => v.id === id)?.name ?? t('Unknown')

  const saveReading = async () => {
    const n = parseFloat(reading)
    if (isNaN(n) || n < ZERO || !readingVehicleId) {
      toast(t('Record not saved'), 'error')
      return
    }
    setSavingReading(true)
    const r = await addOdometerReading({
      vehicle_id: readingVehicleId,
      reading: n,
      recorded_at: recordedAt ? `${recordedAt}T00:00:00Z` : new Date().toISOString(),
      source: 'manual',
      notes: '',
    })
    setSavingReading(false)
    if (r.ok) {
      toast(t('Reading added'))
      setReading('')
    } else {
      toast(r.error ?? t('Record not saved'), 'error')
    }
  }

  const saveShift = async () => {
    if (!startedAt || !shiftVehicleId) {
      toast(t('Record not saved'), 'error')
      return
    }
    const toIso = (v: string) => (v ? `${v}T00:00:00Z` : null)
    setSavingShift(true)
    const r = await addDriverShift({
      vehicle_id: shiftVehicleId,
      started_at: `${startedAt}T00:00:00Z`,
      ended_at: toIso(endedAt),
      start_odometer: startOdometer ? parseFloat(startOdometer) : null,
      end_odometer: endOdometer ? parseFloat(endOdometer) : null,
      notes: shiftNotes,
    })
    setSavingShift(false)
    if (r.ok) {
      toast(t('Shift added'))
      setStartedAt('')
      setEndedAt('')
      setStartOdometer('')
      setEndOdometer('')
      setShiftNotes('')
    } else {
      toast(r.error ?? t('Record not saved'), 'error')
    }
  }

  return (
    <Card className="mt-4 animate-slide-up">
      <CardHeader title={t('Log readings')} subtitle={t('Distance for per-km metrics')} />

      {/* Odometer reading */}
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('Odometer')}>
            <Input
              type="number"
              min={0}
              step="any"
              value={reading}
              onChange={(e) => setReading(e.target.value)}
              placeholder="0"
            />
          </Field>
          <Field label={t('Date')}>
            <Input
              type="date"
              value={recordedAt}
              onChange={(e) => setRecordedAt(e.target.value)}
            />
          </Field>
          <Field label={t('Vehicle')}>
            <Select
              value={readingVehicleId}
              onChange={(e) => setReadingVehicleId(e.target.value)}
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end">
            <Button onClick={saveReading} loading={savingReading}>
              {t('Add reading')}
            </Button>
          </div>
        </div>

        {recentReadings.length > ZERO ? (
          <div className="space-y-1">
            {recentReadings.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between text-xs text-muted"
              >
                <span>
                  {vehicleName(r.vehicle_id)} · {formatDate(r.recorded_at)} ·{' '}
                  {displayDistance(r.reading, unit)}
                </span>
                <button
                  onClick={() => deleteOdometerReading(r.id)}
                  className="text-faint transition hover:text-red-500"
                  aria-label={t('Delete')}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-faint">{t('No readings yet')}</p>
        )}
      </div>

      {/* Divider */}
      <div className="my-4 border-t border-hair" />

      {/* Driver shift */}
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('Vehicle')}>
          <Select
            value={shiftVehicleId}
            onChange={(e) => setShiftVehicleId(e.target.value)}
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Shift start')}>
          <Input
            type="date"
            value={startedAt}
            onChange={(e) => setStartedAt(e.target.value)}
          />
        </Field>
        <Field label={t('Shift end')}>
          <Input
            type="date"
            value={endedAt}
            onChange={(e) => setEndedAt(e.target.value)}
          />
        </Field>
        <div />
        <Field label={t('Start odo')}>
          <Input
            type="number"
            min={0}
            step="any"
            value={startOdometer}
            onChange={(e) => setStartOdometer(e.target.value)}
          />
        </Field>
        <Field label={t('End odo')}>
          <Input
            type="number"
            min={0}
            step="any"
            value={endOdometer}
            onChange={(e) => setEndOdometer(e.target.value)}
          />
        </Field>
        <Field label={t('Notes')} className="col-span-2">
          <Input
            value={shiftNotes}
            onChange={(e) => setShiftNotes(e.target.value)}
            placeholder={t('e.g. Uber 10 shifts')}
          />
        </Field>
        <div className="col-span-2 flex justify-end">
          <Button variant="secondary" onClick={saveShift} loading={savingShift}>
            {t('Add shift')}
          </Button>
        </div>
      </div>

      {recentShifts.length > ZERO && (
        <div className="mt-3 space-y-1">
          {recentShifts.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between text-xs text-muted"
            >
              <span>
                {vehicleName(s.vehicle_id)} · {formatDate(s.started_at)}
                {s.end_odometer != null ? ` · ${displayDistance(s.end_odometer, unit)}` : ''}
              </span>
              <button
                onClick={() => deleteDriverShift(s.id)}
                className="text-faint transition hover:text-red-500"
                aria-label={t('Delete')}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export function ProfitabilityPage({ onGoToVehicle }: { onGoToVehicle: () => void }) {
  const {
    activeVehicle,
    vehicles,
    settings,
    loading,
    incomeFor,
    fuelFor,
    expensesFor,
    serviceHistoryFor,
    odometerReadings,
  } = useData()
  const { t } = useI18n()

  const currency = settings?.currency ?? 'EGP'
  const unit = settings?.distance_unit ?? 'km'

  const [scope, setScope] = useState<Scope>('active')
  const [range, setPeriod] = usePeriod()

  const readingsFor = (vehicleId: string) =>
    odometerReadings.filter((r) => r.vehicle_id === vehicleId)

  const activeScopeVehicle = activeVehicle
  const useAll = scope === 'all'
  const singleScopeVehicles = activeScopeVehicle ? [activeScopeVehicle] : []
  const scopeVehicles = useMemo(() => useAll ? vehicles : singleScopeVehicles, [useAll, vehicles, activeScopeVehicle])

  const profit = useMemo(() => {
    const { from, to } = range
    const prev = previousPeriodRange(from, to)

    const build = (f: string, tt: string) => {
      const parts = scopeVehicles.map((v) =>
        computeProfitability({
          fuel: fuelFor(v.id),
          maintenance: serviceHistoryFor(v.id),
          expenses: expensesFor(v.id),
          income: incomeFor(v.id),
          readings: readingsFor(v.id),
          vehicle: v,
          from: f,
          to: tt,
        })
      )
      return consolidateProfitability(parts)
    }

    const current = build(from, to)
    const previous = prev ? build(prev.from, prev.to) : null
    return { current, previous }
  }, [scopeVehicles, range, fuelFor, serviceHistoryFor, expensesFor, incomeFor, odometerReadings])

  const p = profit.current
  const prev = profit.previous

  const cashProfitPerKm =
    p.distanceKm != null && p.distanceKm > ZERO ? p.cashProfit / p.distanceKm : null
  const netProfitPerKm = p.economicProfitPerKm ?? cashProfitPerKm
  const prevNetProfitPerKm =
    prev != null && prev.distanceKm != null && prev.distanceKm > ZERO
      ? prev.economicProfitPerKm ?? prev.cashProfit / prev.distanceKm
      : null
  const netPerKmDelta =
    netProfitPerKm != null && prevNetProfitPerKm != null ? netProfitPerKm - prevNetProfitPerKm : null
  const trueCostDelta =
    p.trueCostPerKm != null && prev?.trueCostPerKm != null ? p.trueCostPerKm - prev.trueCostPerKm : null

  const noVehicles = vehicles.length === ZERO
  const noDataInScope =
    p.distanceKm == null &&
    p.netIncome === ZERO &&
    p.cashCost === ZERO &&
    p.economicProfit == null

  if (loading) {
    return (
      <div>
        <PageHeader title="Profitability" subtitle={t('Driver profitability')} />
        <Card className="animate-slide-up">
          <div className="py-8 text-center text-sm text-faint">{t('Loading…')}</div>
        </Card>
      </div>
    )
  }

  if (noVehicles) {
    return (
      <div>
        <PageHeader title="Profitability" subtitle={t('Driver profitability')} />
        <EmptyState
          icon={Car}
          title={t('No vehicle yet')}
          description={t('Add a vehicle to start measuring per-km profitability.')}
          action={
            <Button onClick={onGoToVehicle}>
              <Car className="size-4" /> {t('Add vehicle')}
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Profitability"
        subtitle={range.label}
        actions={
          <>
            <Tabs tabs={PERIOD_PRESETS.map((p) => ({ ...p, label: t(p.label) }))} value={range.preset} onChange={(k) => setPeriod(k as PeriodPreset)} />
            <Select
              value={scope}
              onChange={(e) => setScope(e.target.value as Scope)}
              className="w-40"
            >
              <option value="active">{t('Active vehicle')}</option>
              <option value="all">{t('All vehicles')}</option>
            </Select>
          </>
        }
      />

      {noDataInScope ? (
        <div>
          <EmptyState
            icon={Wallet}
            title={t('No profitability data yet')}
            description={t('Log income, fuel, maintenance and expenses to see per-km profit.')}
            action={
              <Button onClick={onGoToVehicle}>
                <Car className="size-4" /> {t('Add vehicle')}
              </Button>
            }
          />
          <LogEntry vehicles={vehicles} unit={unit} />
        </div>
      ) : (
        <>
          {/* Signature KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label={t('Net profit per km')}
              value={netProfitPerKm != null ? `${formatCurrency(netProfitPerKm, currency)} ${t('per km')}` : UNAVAILABLE}
              sub={
                netPerKmDelta != null
                  ? `${deltaArrow(netPerKmDelta)} ${formatCurrency(Math.abs(netPerKmDelta), currency)} ${t('vs previous period')}`
                  : undefined
              }
              icon={PiggyBank}
              tone={profitTone(netProfitPerKm)}
            />
            <Kpi
              label={t('True cost per km')}
              value={p.trueCostPerKm != null ? `${formatCurrency(p.trueCostPerKm, currency)} ${t('per km')}` : UNAVAILABLE}
              sub={
                trueCostDelta != null
                  ? `${deltaArrow(-trueCostDelta)} ${formatCurrency(Math.abs(trueCostDelta), currency)} ${t('vs previous period')}`
                  : undefined
              }
              icon={Ruler}
              tone="neutral"
            />
            <Kpi
              label={t('Distance')}
              value={p.distanceKm != null ? displayDistance(p.distanceKm, unit) : UNAVAILABLE}
              sub={p.distanceKm == null ? t('No distance data') : undefined}
              icon={Ruler}
            />
            <Kpi
              label={t('Cash profit')}
              value={formatCurrency(p.cashProfit, currency)}
              sub={
                p.economicProfit != null
                  ? `${t('Economic profit')} ${formatCurrency(p.economicProfit, currency)}`
                  : t('No depreciation set')
              }
              icon={PiggyBank}
              tone={profitTone(p.cashProfit)}
            />
          </div>

          {/* Breakdown */}
          <Card className="mt-4 animate-slide-up">
            <CardHeader
              title={t('Period breakdown')}
              subtitle={range.label}
            />
            <div className="space-y-2">
              {(
                [
                  { label: t('Net income'), value: p.netIncome, tone: 'text-strong' },
                  { label: t('Fuel cost'), value: p.fuelCost, tone: 'text-strong' },
                  { label: t('Maintenance cost'), value: p.maintenanceCost, tone: 'text-strong' },
                  { label: t('Other expenses'), value: p.otherCost, tone: 'text-strong' },
                  { label: t('Cash cost'), value: p.cashCost, tone: 'text-muted' },
                  ...(p.periodDepreciation != null
                    ? [{ label: t('Depreciation'), value: p.periodDepreciation, tone: 'text-muted' }]
                    : []),
                  ...(p.economicCost != null
                    ? [{ label: t('Economic cost'), value: p.economicCost, tone: 'text-muted' }]
                    : []),
                ] as { label: string; value: number; tone: string }[]
              ).map((row) => (
                <div key={row.label} className="flex items-center justify-between text-sm">
                  <span className={row.tone}>{row.label}</span>
                  <span className="font-medium tabular-nums">
                    {formatCurrency(row.value, currency)}
                  </span>
                </div>
              ))}

              {p.revenuePerKm != null && (
                <div className="flex items-center justify-between border-t border-hair pt-2 text-sm">
                  <span className="text-muted">{t('Revenue per km')}</span>
                  <span className="font-medium tabular-nums">
                    {formatCurrency(p.revenuePerKm, currency)} {t('per km')}
                  </span>
                </div>
              )}
              {p.breakEvenPerKm != null && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted">{t('Break-even per km')}</span>
                  <span className="font-medium tabular-nums">
                    {formatCurrency(p.breakEvenPerKm, currency)} {t('per km')}
                  </span>
                </div>
              )}
            </div>

            {p.unclassifiedIncome > ZERO && (
              <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-medium">{t('Some income is unclassified')}</p>
                  <p>
                    {formatNumber(p.unclassifiedIncome)} {currency}{' '}
                    {t('was recorded without a breakdown and is included in net income.')}
                  </p>
                </div>
              </div>
            )}
          </Card>

          <LogEntry vehicles={vehicles} unit={unit} />
        </>
      )}
    </div>
  )
}
