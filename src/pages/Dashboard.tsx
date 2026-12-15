import { useMemo, useState } from 'react'
import {
  Car,
  Fuel,
  Gauge,
  Info,
  Plus,
  Receipt,
  TrendingDown,
  TrendingUp,
  Wallet,
  Wrench,
  Calendar,
  AlertCircle,
  Clock,
} from 'lucide-react'
import { useData } from '../context/data'
import { useI18n } from '../context/i18n'
import { useToast } from '../components/ui'
import { AddVehicleModal } from '../components/AddVehicleModal'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Kpi,
  PageHeader,
  Select,
  Tabs,
} from '../components/ui'
import { computeAggregates, inPeriod, periodStartIso, distanceDriven, scheduleStatus } from '../lib/calc'
import { displayDistance, formatDate, formatCurrency, formatNumber, todayISO } from '../lib/format'
import type { PeriodKey } from '../lib/types'

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: '1m', label: '1 month' },
  { key: '3m', label: '3 months' },
  { key: '6m', label: '6 months' },
  { key: '1y', label: '1 year' },
  { key: 'all', label: 'All time' },
]

const labelFor = (p: PeriodKey) => PERIODS.find((x) => x.key === p)?.label ?? p

export function Dashboard({ onGoToVehicle }: { onGoToVehicle: () => void }) {
  const {
    activeVehicle,
    settings,
    loading,
    fuelFor,
    serviceHistoryFor,
    expensesFor,
    incomeFor,
    vehicles,
  } = useData()
  const { t } = useI18n()
  const { toast } = useToast()
  const [period, setPeriod] = useState<PeriodKey>('3m')
  const [isAddVehicleOpen, setIsAddVehicleOpen] = useState(false)

  const currency = settings?.currency ?? 'EGP'
  const unit = settings?.distance_unit ?? 'km'

  const data = useMemo(() => {
    if (!activeVehicle) return null
    const id = activeVehicle.id
    const fuel = fuelFor(id)
    const maintenance = serviceHistoryFor(id)
    const expenses = expensesFor(id)
    const income = incomeFor(id)
    const agg = computeAggregates(fuel, maintenance, expenses, income, period)
    return { fuel, maintenance, expenses, income, agg }
  }, [activeVehicle, fuelFor, serviceHistoryFor, expensesFor, incomeFor, period])

  // Current odometer reading and last update
  const currentOdometer = activeVehicle?.current_odometer ?? 0
  const lastOdometerUpdate = activeVehicle?.updated_at
    ? formatDate(activeVehicle.updated_at.split('T')[0])
    : t('Never')

  // Total km driven from initial odometer
  const initialOdometer = activeVehicle?.initial_odometer ?? 0
  const totalKmDriven = Math.max(0, Number(currentOdometer) - Number(initialOdometer))

  // Km driven in period
  const periodKm = data?.agg.distanceKm ?? 0

  // Upcoming maintenance
  const upcomingMaintenance = useMemo(() => {
    if (!activeVehicle) return []
    const maintenance = serviceHistoryFor(activeVehicle.id)
    const schedules = activeVehicle.maintenance_schedules ?? []
    const thresholdKm = settings?.reminder_threshold_km ?? 500
    return schedules
      .map(s => scheduleStatus(s, currentOdometer, thresholdKm))
      .filter(s => s.status === 'overdue' || s.status === 'approaching')
      .sort((a, b) => (a.remainingKm ?? 0) - (b.remainingKm ?? 0))
      .slice(0, 3)
  }, [activeVehicle, serviceHistoryFor, currentOdometer, settings])

  if (!activeVehicle) {
    return (
      <>
        <PageHeader title="Dashboard" subtitle={t('Pick a vehicle to see its numbers')} />
        <EmptyState
          icon={Car}
          title={t('No vehicle yet')}
          description={t('Add your first vehicle to start tracking fuel, maintenance, expenses and income.')}
          action={
            <Button onClick={() => setIsAddVehicleOpen(true)}>
              <Plus className="size-4" /> {t('Add your first vehicle')}
            </Button>
          }
        />
        <AddVehicleModal
          open={isAddVehicleOpen}
          onClose={() => setIsAddVehicleOpen(false)}
          onSuccess={() => {}}
        />
      </>
    )
  }

  const a = data!.agg
  const distDisplay = a.distanceKm === null ? '—' : displayDistance(a.distanceKm, unit)

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={`${activeVehicle.name}'s dashboard`}
        subtitle={`${t('As of')} ${formatDate(todayISO())} · ${labelFor(period)}`}
        actions={
          <>
            <Tabs tabs={PERIODS.map((p) => ({ ...p, label: t(p.label) }))} value={period} onChange={(k) => setPeriod(k as PeriodKey)} />
            <Button variant="outline" size="sm" onClick={() => setIsAddVehicleOpen(true)}>
              <Plus className="size-3.5" /> {t('Add vehicle')}
            </Button>
          </>
        }
      />

      {loading ? (
        <Card><div className="py-6 text-center text-sm text-zinc-500 animate-pulse-soft">{t('Loading…')}</div></Card>
      ) : null}

      {/* Vehicle Info Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 animate-slide-up">
        <Card className="p-4 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
              <Gauge className="size-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t('Current Odometer')}</p>
              <p className="text-xl font-bold tabular-nums">{displayDistance(currentOdometer, unit)}</p>
              <p className="text-xs text-zinc-400 dark:text-zinc-500">{t('Last updated')} {lastOdometerUpdate}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
              <Calendar className="size-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t('Total Km Driven')}</p>
              <p className="text-xl font-bold tabular-nums">{displayDistance(totalKmDriven, unit)}</p>
              <p className="text-xs text-zinc-400 dark:text-zinc-500">{t('Since initial reading')}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
              <Clock className="size-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t('Km Driven This Period')}</p>
              <p className="text-xl font-bold tabular-nums">{displayDistance(periodKm, unit)}</p>
              <p className="text-xs text-zinc-400 dark:text-zinc-500">{labelFor(period)}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Upcoming Maintenance */}
      {upcomingMaintenance.length > 0 && (
        <Card className="mt-3 animate-slide-up delay-75">
          <CardHeader
            title={t('Upcoming Maintenance')}
            subtitle={t('Based on your service schedules')}
            right={
              <Badge tone={upcomingMaintenance.some(m => m.status === 'overdue') ? 'red' : 'amber'}>
                {upcomingMaintenance.filter(m => m.status === 'overdue').length} {t('overdue')}
              </Badge>
            }
          />
          <div className="space-y-2">
            {upcomingMaintenance.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 bg-zinc-50 dark:bg-zinc-800 rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2 rounded-lg ${
                      item.status === 'overdue'
                        ? 'bg-red-100 dark:bg-red-900/30'
                        : item.status === 'approaching'
                        ? 'bg-amber-100 dark:bg-amber-900/30'
                        : 'bg-green-100 dark:bg-green-900/30'
                    }`}
                  >
                    <Wrench className={`size-4 ${
                      item.status === 'overdue'
                        ? 'text-red-600 dark:text-red-400'
                        : item.status === 'approaching'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-green-600 dark:text-green-400'
                    }`} />
                  </div>
                  <div>
                    <p className="font-medium">{item.dueLabel}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {item.remainingKm !== null
                        ? `${t('in')} ${formatNumber(item.remainingKm)} km`
                        : t('Due now')}
                    </p>
                  </div>
                </div>
                <Badge
                  tone={
                    item.status === 'overdue' ? 'red' : item.status === 'approaching' ? 'amber' : 'green'
                  }
                >
                  {item.status === 'overdue'
                    ? `${t('Overdue by')} ${formatNumber(Math.abs(item.remainingKm ?? 0))} km`
                    : item.status === 'approaching'
                    ? t('Approaching')
                    : t('OK')}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 animate-slide-up">
        <Kpi
          className="hover:scale-[1.02] transition-transform duration-300 spring"
          label={t('Distance driven')}
          value={distDisplay}
          sub={
            a.fuelRecords > 0
              ? `${a.fuelRecords} ${t('fuel records in period')}`
              : t('No fuel records in period')
          }
          icon={Gauge}
          tone="indigo"
        />
        <Kpi
          className="hover:scale-[1.02] transition-transform duration-300 spring"
          label={t('Total expenses')}
          value={formatCurrency(a.totalExpenses, currency)}
          sub={`${t('Fuel')} ${formatCurrency(a.totalFuel, currency)} · ${t('Maint')} ${formatCurrency(a.totalMaintenance, currency)}`}
          icon={Wallet}
          tone="red"
        />
        <Kpi
          className="hover:scale-[1.02] transition-transform duration-300 spring"
          label={t('Total income')}
          value={formatCurrency(a.totalIncome, currency)}
          sub={a.avgFuelLpm !== null ? `${formatNumber(a.avgFuelLpm)} L/100km avg` : '—'}
          icon={Receipt}
          tone="green"
        />
        <Kpi
          className="hover:scale-[1.02] transition-transform duration-300 spring"
          label={t('Net profit')}
          value={formatCurrency(a.netProfit, currency)}
          sub={
            a.profitMargin === null
              ? t('No income recorded')
              : `${t('Margin')} ${formatNumber(a.profitMargin * 100)}%`
          }
          icon={a.netProfit >= 0 ? TrendingUp : TrendingDown}
          tone={a.netProfit >= 0 ? 'green' : 'amber'}
        />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 animate-slide-up delay-75">
        <Kpi
          className="hover:scale-[1.02] transition-transform duration-300 spring"
          label={t('Cost per km')}
          value={a.costPerKm === null ? '—' : formatCurrency(a.costPerKm, currency)}
          sub={a.distanceKm === null ? t('Needs ≥2 fuel records') : undefined}
          icon={Wallet}
        />
        <Kpi
          className="hover:scale-[1.02] transition-transform duration-300 spring"
          label={t('Income per km')}
          value={a.incomePerKm === null ? '—' : formatCurrency(a.incomePerKm, currency)}
          sub={a.distanceKm === null ? t('Needs ≥2 fuel records') : undefined}
          icon={Receipt}
        />
        <Kpi
          className="hover:scale-[1.02] transition-transform duration-300 spring"
          label={t('Fuel')}
          value={formatCurrency(a.totalFuel, currency)}
          sub={`${formatNumber(a.fuelRecords)} ${t('fills in period')}`}
          icon={Fuel}
          tone="blue"
        />
        <Kpi
          className="hover:scale-[1.02] transition-transform duration-300 spring"
          label={t('Maintenance')}
          value={formatCurrency(a.totalMaintenance, currency)}
          sub={`${data!.maintenance.filter((m) => inPeriod(m.date, periodStartIso(period))).length} ${t('service records in period')}`}
          icon={Wrench}
          tone="amber"
        />
      </div>

      {/* P&L card */}
      <Card className="mt-3 animate-slide-up delay-150">
        <CardHeader
          title={t('Profit & loss')}
          subtitle={`${labelFor(period)} · ${activeVehicle.name}`}
          right={
            a.netProfit >= 0 ? (
              <Badge tone="green">{t('In the black')}</Badge>
            ) : a.totalIncome > 0 ? (
              <Badge tone="amber">{t('In the red')}</Badge>
            ) : (
              <Badge tone="neutral">{t('No income yet')}</Badge>
            )
          }
        />
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Income')}</div>
            <div className="text-lg font-semibold tabular-nums">
              {formatCurrency(a.totalIncome, currency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Expenses')}</div>
            <div className="text-lg font-semibold tabular-nums">
              {formatCurrency(a.totalExpenses, currency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Net profit')}</div>
            <div className="text-lg font-semibold tabular-nums">
              {formatCurrency(a.netProfit, currency)}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Margin')}</div>
            <div className="text-lg font-semibold tabular-nums">
              {a.profitMargin === null ? '—' : `${formatNumber(a.profitMargin * 100)}%`}
            </div>
          </div>
        </div>
      </Card>

      {data!.fuel.length === 0 && data!.expenses.length === 0 &&
        data!.maintenance.length === 0 &&
        data!.income.length === 0 ? (
        <Card className="mt-3">
          <CardHeader
            title={t('Nothing recorded yet')}
            subtitle={t('Start by adding a fuel record or an expense.')}
          />
          <p className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <Info className="size-4" />
            {t('Use the Fuel, Maintenance, Expenses and Income tabs to log rides.')}
          </p>
        </Card>
      ) : null}

      <div className="mt-4 text-xs text-zinc-400 dark:text-zinc-500">
        <button
          type="button"
          className="underline hover:text-zinc-600 dark:hover:text-zinc-300"
          onClick={() => toast(t('Distance = max − min odometer across fuel records in the period'), 'info')}
        >
          {t('How are these calculated?')}
        </button>
      </div>

      <AddVehicleModal
        open={isAddVehicleOpen}
        onClose={() => setIsAddVehicleOpen(false)}
        onSuccess={() => {}}
      />
    </div>
  )
}

export function PeriodSelect({
  value,
  onChange,
}: {
  value: PeriodKey
  onChange: (p: PeriodKey) => void
}) {
  return (
    <Select
      value={value}
      onChange={(e) => onChange(e.target.value as PeriodKey)}
      className="h-9 w-36 text-sm"
    >
      {PERIODS.map((p) => (
        <option key={p.key} value={p.key}>
          {p.label}
        </option>
      ))}
    </Select>
  )
}
