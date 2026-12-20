import { useMemo, useState } from 'react'
import { Car, Plus, ChevronDown, ChevronUp } from 'lucide-react'
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { useData } from '../context/data'
import { useI18n } from '../context/i18n'
import { AddVehicleModal } from '../components/AddVehicleModal'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Kpi,
  PageHeader,
  Tabs,
} from '../components/ui'
import { computeAggregates } from '../lib/calc'
import { formatDate, formatCurrency, formatNumber, todayISO } from '../lib/format'
import { usePeriod, PERIOD_PRESETS } from '../lib/period'
import type { PeriodPreset } from '../lib/types'

const PERCENTAGE_MULTIPLIER = 100

// Chart constants (mirrored from Reports.tsx so both charts share tokens)
const CHART_COLORS = {
  income: 'var(--pos)',
  fuel: 'var(--fuel)',
  maintenance: 'var(--maint)',
  other: 'var(--neg)',
}
const TICK_FONT = 11
const BAR_RADIUS = 4
const PAD_LEN = 2
const YEAR_SLICE = 2
const MONTHS_IN_YEAR = 12
const MONTH_KEY_LEN = 7
const ISO_MONTH_LEN = 7
const ALL_TIME_START = '0001-01-01'
const TOOLTIP_STYLE = {
  backgroundColor: 'var(--surface)',
  border: '1px solid var(--hair)',
  borderRadius: '8px',
}

function monthKeyFromDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(PAD_LEN, '0')}`
}

function nextMonthKey(monthKey: string): string {
  const d = new Date(monthKey + '-01')
  return monthKeyFromDate(new Date(d.getFullYear(), d.getMonth() + 1, 1))
}

function generateMonthKeys(fromIso: string): string[] {
  const start = new Date(fromIso)
  const now = new Date()
  const sy = start.getFullYear()
  const sm = start.getMonth()
  const ey = now.getFullYear()
  const em = now.getMonth()
  const count = (ey - sy) * MONTHS_IN_YEAR + (em - sm) + 1
  return Array.from({ length: count }, (_, i) => monthKeyFromDate(new Date(sy, sm + i, 1)))
}

function minRecordMonth(d: {
  fuel: { date: string }[]
  maintenance: { date: string }[]
  expenses: { date: string }[]
  income: { date: string }[]
}): string {
  // all-time period must not enumerate months from year 1 — start at the first record month
  const dates = [...d.fuel, ...d.maintenance, ...d.expenses, ...d.income].map((r) => r.date)
  return dates.length ? dates.reduce((a, b) => (b < a ? b : a)).slice(0, MONTH_KEY_LEN) : monthKeyFromDate(new Date())
}

function monthLabel(v: string): string {
  const [y, m] = v.split('-')
  return `${m}/${y.slice(YEAR_SLICE)}`
}

export function Dashboard({ onGoToVehicle }: { onGoToVehicle: () => void }) {
  const {
    activeVehicle,
    settings,
    loading,
    fuelFor,
    serviceHistoryFor,
    expensesFor,
    incomeFor,
  } = useData()
  const { t } = useI18n()
  const [range, setPeriod] = usePeriod()
  const [isAddVehicleOpen, setIsAddVehicleOpen] = useState(false)

  const currency = settings?.currency ?? 'EGP'

  const data = useMemo(() => {
    if (!activeVehicle) return null
    const id = activeVehicle.id
    const fuel = fuelFor(id)
    const maintenance = serviceHistoryFor(id)
    const expenses = expensesFor(id)
    const income = incomeFor(id)
    const agg = computeAggregates(fuel, maintenance, expenses, income, range.from, range.to)
    return { fuel, maintenance, expenses, income, agg }
  }, [activeVehicle, fuelFor, serviceHistoryFor, expensesFor, incomeFor, range])

  // Monthly income vs expenses for the chart (same bucketing as Reports)
  const monthlyData = useMemo(() => {
    if (!data) return []
    const fromMonth = range.from === ALL_TIME_START ? minRecordMonth(data) : range.from.slice(0, ISO_MONTH_LEN) + '-01'
    return generateMonthKeys(fromMonth).map((monthKey) => {
      const nextKey = nextMonthKey(monthKey)
      const between = (date: string) => date >= monthKey && date < nextKey
      return {
        month: monthKey,
        income: data.income.filter((r) => between(r.date)).reduce((s, r) => s + Number(r.amount), 0),
        fuel: data.fuel.filter((r) => between(r.date)).reduce((s, r) => s + Number(r.total_amount), 0),
        maintenance: data.maintenance.filter((r) => between(r.date)).reduce((s, r) => s + Number(r.cost), 0),
        other: data.expenses.filter((r) => between(r.date)).reduce((s, r) => s + Number(r.amount), 0),
      }
    })
  }, [data, range])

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
          onSuccess={() => onGoToVehicle()}
        />
      </>
    )
  }

  const a = data!.agg
  const negative = a.netProfit < 0
  const perKm =
    a.costPerKm !== null && a.incomePerKm !== null ? a.incomePerKm - a.costPerKm : null
  const noData =
    a.fuelRecords === 0 &&
    data!.maintenance.length === 0 &&
    data!.expenses.length === 0 &&
    data!.income.length === 0

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={activeVehicle.name}
        subtitle={`${range.label} · ${formatDate(todayISO())}`}
        actions={
          <>
            <Tabs tabs={PERIOD_PRESETS.map((p) => ({ ...p, label: t(p.label) }))} value={range.preset} onChange={(k) => setPeriod(k as PeriodPreset)} />
            <Button variant="outline" size="sm" onClick={() => setIsAddVehicleOpen(true)}>
              <Plus className="size-3.5" /> {t('Add vehicle')}
            </Button>
          </>
        }
      />

      {loading ? (
        <Card>
          <div className="py-6 text-center text-sm text-muted animate-pulse-soft">{t('Loading…')}</div>
        </Card>
      ) : (
        <>
          {/* Hero — Am I making money? */}
          <Card className="animate-slide-up">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted">{t('Am I making money?')}</p>
                <p
                  className={`mt-1 text-4xl font-display font-extrabold tracking-tight tabular-nums ${
                    negative ? 'text-neg' : 'text-pos'
                  }`}
                >
                  {formatCurrency(a.netProfit, currency)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Badge tone={negative ? 'neg' : 'pos'}>
                  {negative ? t('In the red') : t('In the green')}
                </Badge>
                {a.profitMargin !== null && (
                  <p className="text-xs text-muted">
                    {t('Margin')} {formatNumber(a.profitMargin * PERCENTAGE_MULTIPLIER)}%
                  </p>
                )}
              </div>
            </div>

            {/* Where the money went */}
            {(a.totalFuel > 0 || a.totalMaintenance > 0) && (
              <div className="mt-5">
                <div className="flex h-3 overflow-hidden rounded-full bg-surface2">
                  <div
                    className="bg-fuel"
                    style={{ width: `${(a.totalFuel / a.totalExpenses) * PERCENTAGE_MULTIPLIER}%` }}
                  />
                  <div
                    className="bg-maint"
                    style={{ width: `${(a.totalMaintenance / a.totalExpenses) * PERCENTAGE_MULTIPLIER}%` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-fuel" />
                    {t('Fuel')} <b className="tabular-nums">{formatCurrency(a.totalFuel, currency)}</b>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-maint" />
                    {t('Maintenance')} <b className="tabular-nums">{formatCurrency(a.totalMaintenance, currency)}</b>
                  </span>
                </div>
                {a.totalIncome > 0 && (
                  <p className="mt-2 text-xs text-muted">
                    {t('Income of')}{' '}
                    <b className="text-ink">{formatCurrency(a.totalIncome, currency)}</b>{' '}
                    {t('covers')}{' '}
                    <b className="text-ink">
                      {formatNumber(Math.min(a.totalIncome / a.totalExpenses, 1) * PERCENTAGE_MULTIPLIER)}%
                    </b>{' '}
                    {t('of')} {formatCurrency(a.totalExpenses, currency)} {t('in costs')}
                  </p>
                )}
              </div>
            )}
          </Card>

          {/* Per-km insight */}
          {perKm !== null && (
            <div
              className={`mt-3 rounded-card px-4 py-3 text-sm font-medium ${
                perKm < 0 ? 'bg-ink text-bg' : 'bg-posSoft text-pos'
              }`}
            >
              {perKm < 0 ? t('You lose') : t('You earn')}{' '}
              {formatCurrency(Math.abs(perKm), currency)} {t('on every km you drive')}
            </div>
          )}

          {/* KPI row (mirrors Reports) */}
          <div className="mt-3 grid grid-cols-2 gap-3 animate-slide-up">
            <Kpi
              label={t('Income')}
              value={formatCurrency(a.totalIncome, currency)}
              sub={t('Total earnings')}
              icon={ChevronUp}
              tone="pos"
            />
            <Kpi
              label={t('Expenses')}
              value={formatCurrency(a.totalExpenses, currency)}
              sub={`Fuel ${formatCurrency(a.totalFuel, currency)} · ${t('Maint')} ${formatCurrency(a.totalMaintenance, currency)}`}
              icon={ChevronDown}
              tone="neg"
            />
            <Kpi
              label={t('Cost/km')}
              value={a.costPerKm === null ? '—' : formatCurrency(a.costPerKm, currency)}
              sub={a.distanceKm === null ? t('Needs ≥2 fuel records') : undefined}
              icon={ChevronDown}
              tone="neutral"
            />
            <Kpi
              label={t('Avg Consumption')}
              value={a.avgFuelLpm !== null ? `${formatNumber(a.avgFuelLpm)} ${t('L/100km')}` : '—'}
              sub={t('Full-tank method')}
              icon={ChevronDown}
              tone="warn"
            />
          </div>

          {/* Monthly Income vs Expenses */}
          {!noData && (
            <Card className="mt-4 animate-slide-up delay-150">
              <CardHeader title={t('Monthly Income vs Expenses')} subtitle={range.label} />
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-hair" />
                    <XAxis
                      dataKey="month"
                      tickFormatter={monthLabel}
                      tick={{ fill: 'currentColor', fontSize: TICK_FONT }}
                      axisLine={{ stroke: 'currentColor' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => formatCurrency(v, currency)}
                      tick={{ fill: 'currentColor', fontSize: TICK_FONT }}
                      axisLine={{ stroke: 'currentColor' }}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(v: number) => [formatCurrency(v, currency), '']}
                      labelFormatter={monthLabel}
                      contentStyle={TOOLTIP_STYLE}
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="income"
                      name={t('Income')}
                      stroke={CHART_COLORS.income}
                      fill={CHART_COLORS.income}
                      fillOpacity={0.15}
                      strokeWidth={2}
                      className="animate-chart-draw"
                    />
                    <Bar
                      dataKey="fuel"
                      name={t('Fuel')}
                      fill={CHART_COLORS.fuel}
                      fillOpacity={0.6}
                      radius={[BAR_RADIUS, BAR_RADIUS, 0, 0]}
                      className="animate-bar-grow"
                    />
                    <Bar
                      dataKey="maintenance"
                      name={t('Maintenance')}
                      fill={CHART_COLORS.maintenance}
                      fillOpacity={0.6}
                      radius={[BAR_RADIUS, BAR_RADIUS, 0, 0]}
                      className="animate-bar-grow"
                    />
                    <Bar
                      dataKey="other"
                      name={t('Other')}
                      fill={CHART_COLORS.other}
                      fillOpacity={0.6}
                      radius={[BAR_RADIUS, BAR_RADIUS, 0, 0]}
                      className="animate-bar-grow"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {noData ? (
            <Card className="mt-3">
              <CardHeader
                title={t('Nothing recorded yet')}
                subtitle={t('Start by adding a fuel record or an expense.')}
              />
              <p className="text-sm text-muted">
                {t('Use the Fuel, Maintenance, Expenses and Income tabs to log rides.')}
              </p>
            </Card>
          ) : null}
        </>
      )}

      <AddVehicleModal
        open={isAddVehicleOpen}
        onClose={() => setIsAddVehicleOpen(false)}
        onSuccess={() => onGoToVehicle()}
      />
    </div>
  )
}
