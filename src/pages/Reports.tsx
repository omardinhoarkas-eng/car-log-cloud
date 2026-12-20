import { useMemo, useState } from 'react'
import { Printer, Download, ChevronDown, ChevronUp } from 'lucide-react'
import { useData } from '../context/data'
import { useI18n } from '../context/i18n'
import { useToast } from '../components/ui'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ExportButtons,
  Kpi,
  PageHeader,
  Tabs,
} from '../components/ui'
import { computeAggregates, inRange } from '../lib/calc'
import { downloadCsv, downloadXlsx } from '../lib/exporters'
import type { SheetSpec } from '../lib/exporters'
import {
  displayDistance,
  formatCurrency,
  formatDate,
  formatNumber,
  todayISO,
  unitLabel,
} from '../lib/format'
import { usePeriod, PERIOD_PRESETS } from '../lib/period'
import type { PeriodPreset } from '../lib/types'
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  Pie,
  PieChart,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
} from 'recharts'


const CHART_COLORS = {
  income: 'var(--pos)',
  fuel: 'var(--fuel)',
  maintenance: 'var(--maint)',
  other: 'var(--neg)',
}

const SOURCE_COLORS = ['var(--pos)', 'var(--fuel)', 'var(--maint)', 'var(--neg)', 'var(--accent)']

const PCT = 100
const TICK_FONT = 11
const BAR_RADIUS = 4
const PAD_LEN = 2
const YEAR_SLICE = 2
const MIN_FUEL_RECORDS = 2
const MONTHS_IN_YEAR = 12
const MONTH_KEY_LEN = 7
const ISO_MONTH_LEN = 7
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
  // 'all' period must not enumerate months from year 1 — start at the first record month
  const dates = [...d.fuel, ...d.maintenance, ...d.expenses, ...d.income].map((r) => r.date)
  return dates.length ? dates.reduce((a, b) => (b < a ? b : a)).slice(0, MONTH_KEY_LEN) : monthKeyFromDate(new Date())
}

function monthLabel(v: string): string {
  const [y, m] = v.split('-')
  return `${m}/${y.slice(YEAR_SLICE)}`
}

export function ReportsPage({ onGoToVehicle }: { onGoToVehicle: () => void }) {
  const {
    activeVehicle,
    settings,
    loading,
    fuelFor,
    serviceHistoryFor,
    expensesFor,
    incomeFor,
  } = useData()
  const { toast } = useToast()
  const { t } = useI18n()

  const currency = settings?.currency ?? 'EGP'
  const unit = settings?.distance_unit ?? 'km'

  const [range, setPeriod] = usePeriod()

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

  const vehicle = activeVehicle

  // Monthly data for charts
  const monthlyData = useMemo(() => {
    if (!data) return []
    const fromMonth = range.from === '0001-01-01' ? minRecordMonth(data) : range.from.slice(0, ISO_MONTH_LEN) + '-01'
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

  const exportSpec = useMemo<SheetSpec>(
    () => ({
      entity: 'Report',
      headers: ['Month', 'Income', 'Fuel', 'Maintenance', 'Other'],
      rows: monthlyData.map((d) => [d.month, round2(d.income), round2(d.fuel), round2(d.maintenance), round2(d.other)]),
    }),
    [monthlyData],
  )

  function round2(v: number): number {
    return Math.round(v * PCT) / PCT
  }

  // Income by source
  const incomeBySource = useMemo(() => {
    if (!data) return []
    const sourceTotals: Record<string, number> = {}
    data.income
      .filter((r) => inRange(r.date, range.from, range.to))
      .forEach((r) => {
        sourceTotals[r.source] = (sourceTotals[r.source] || 0) + Number(r.amount)
      })
    return Object.entries(sourceTotals).map(([source, amount]) => ({
      source,
      amount,
    }))
  }, [data, range])

  // Expense breakdown
  const expenseBreakdown = useMemo(() => {
    if (!data) return []
    const inPeriod = (date: string) => inRange(date, range.from, range.to)
    const fuel = data.fuel.filter((r) => inPeriod(r.date)).reduce((s, r) => s + Number(r.total_amount), 0)
    const maintenance = data.maintenance.filter((r) => inPeriod(r.date)).reduce((s, r) => s + Number(r.cost), 0)
    const other = data.expenses.filter((r) => inPeriod(r.date)).reduce((s, r) => s + Number(r.amount), 0)

    return [
      { category: t('Fuel'), amount: fuel, color: CHART_COLORS.fuel },
      { category: t('Maintenance'), amount: maintenance, color: CHART_COLORS.maintenance },
      { category: t('Other'), amount: other, color: CHART_COLORS.other },
    ].filter((d) => d.amount > 0)
  }, [data, range, t])

  // Fuel consumption monthly
  const fuelConsumptionMonthly = useMemo(() => {
    if (!data) return []
    const fromMonth = range.from === '0001-01-01' ? minRecordMonth(data) : range.from.slice(0, ISO_MONTH_LEN) + '-01'
    return generateMonthKeys(fromMonth).map((monthKey) => {
      const nextKey = nextMonthKey(monthKey)
      const monthFuel = data.fuel
        .filter((r) => r.date >= monthKey && r.date < nextKey)
        .filter((r) => Number(r.full_tank) && Number(r.quantity_l) > 0)
        .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''))

      let lpm: number | null = null
      if (monthFuel.length >= MIN_FUEL_RECORDS) {
        const sums = monthFuel.reduce(
          (acc, r, i) => {
            if (i > 0) {
              const span = Number(r.odometer) - Number(monthFuel[i - 1].odometer)
              return { litres: acc.litres + Number(r.quantity_l), km: acc.km + (span > 0 ? span : 0) }
            }
            return acc
          },
          { litres: 0, km: 0 },
        )
        if (sums.km > 0) lpm = (sums.litres / sums.km) * PCT
      }

      return { month: monthKey, lpm }
    })
  }, [data, range])

  const handlePrint = () => {
    window.print()
  }

  if (!vehicle) {
    return (
      <>
        <PageHeader title={t('Reports')} subtitle={t('Detailed analytics for your vehicle')} />
        <EmptyState
          icon={ChevronDown}
          title={t('No vehicle selected')}
          description={t('Add or select a vehicle to view reports.')}
          action={
            <Button onClick={onGoToVehicle}>
              <ChevronDown className="size-4" /> {t('Add your first vehicle')}
            </Button>
          }
        />
      </>
    )
  }

  const a = data!.agg
  const distDisplay = a.distanceKm === null ? '—' : displayDistance(a.distanceKm, unit)

  return (
    <div className="animate-fade-in">
      <div className="no-print">
        <PageHeader
          title={t('Reports')}
          subtitle={`${vehicle.name} · ${range.label}`}
          actions={
            <>
              <Tabs tabs={PERIOD_PRESETS.map((p) => ({ ...p, label: t(p.label) }))} value={range.preset} onChange={(k) => setPeriod(k as PeriodPreset)} />
              <Button variant="outline" size="sm" onClick={onGoToVehicle}>
                <ChevronDown className="size-3.5" /> {t('Change vehicle')}
              </Button>
              <Button onClick={handlePrint}>
                <Printer className="size-3.5 me-1.5" /> {t('Print report')}
              </Button>
              <ExportButtons
                hasRows={monthlyData.length > 0}
                entity={t('Report')}
                onCsv={() => downloadCsv(exportSpec)}
                onXlsx={() => downloadXlsx(exportSpec)}
              />
            </>
          }
        />
      </div>

      <div className="print-only mb-4 text-center">
        <h1 className="text-2xl font-bold text-ink">
          {vehicle.name} — {t('Report')}
        </h1>
        <p className="text-muted">
          {range.label} · {t('Generated')} {formatDate(todayISO())}
        </p>
      </div>

      {loading ? (
        <Card className="mt-4">
          <div className="py-6 text-center text-sm text-muted animate-pulse-soft">{t('Loading reports…')}</div>
        </Card>
      ) : (
        <>
          {/* Hero — net profit for the period */}
          <Card className="mt-4 animate-slide-up">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted">
                  {t('Net profit for')} · {range.label}
                </p>
                <p
                  className={`mt-1 text-4xl font-display font-extrabold tracking-tight tabular-nums ${
                    a.netProfit < 0 ? 'text-neg' : 'text-pos'
                  }`}
                >
                  {formatCurrency(a.netProfit, currency)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge tone={a.netProfit < 0 ? 'neg' : 'pos'}>
                  {a.netProfit < 0 ? t('In the red') : t('In the green')}
                </Badge>
                {a.profitMargin !== null && (
                  <span className="text-xs text-muted tabular-nums">
                    {t('Margin')} {formatNumber(a.profitMargin * PCT)}%
                  </span>
                )}
              </div>
            </div>

            {/* Cost distribution bar */}
            {a.totalExpenses > 0 && (
              <div className="mt-4">
                <div className="flex h-3 overflow-hidden rounded-full bg-surface2">
                  {expenseBreakdown.map((d) => (
                    <div
                      key={d.category}
                      style={{ width: `${(d.amount / a.totalExpenses) * PCT}%`, backgroundColor: d.color }}
                    />
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                  {expenseBreakdown.map((d) => (
                    <span key={d.category} className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block size-2 rounded-full"
                        style={{ backgroundColor: d.color }}
                      />
                      {d.category} {formatCurrency(d.amount, currency)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* KPI Row */}
          <div className="grid grid-cols-2 gap-3 mt-3 animate-slide-up">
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

          {/* Charts Row 1: Monthly Income vs Expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4 animate-slide-up delay-150">
            <Card className="hover:shadow-md transition-shadow duration-300">
              <CardHeader title={t('Monthly Income vs Expenses')} subtitle={range.label} />
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={monthlyData.map((d) => ({
                      month: d.month,
                      income: d.income,
                      fuel: d.fuel,
                      maintenance: d.maintenance,
                      other: d.other,
                    }))}
                  >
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

            {/* Charts Row 1: Income by Source Pie */}
            <Card className="hover:shadow-md transition-shadow duration-300">
              <CardHeader title={t('Income by Source')} subtitle={range.label} />
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={incomeBySource}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="amount"
                      nameKey="source"
                      label={({ source, percent }) =>
                        `${source.charAt(0).toUpperCase() + source.slice(1)} ${(percent * PCT).toFixed(0)}%`
                      }
                      labelLine={false}
                      className="animate-scale-in"
                    >
                      {incomeBySource.map((_, i) => (
                        <Cell key={`cell-${i}`} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => [formatCurrency(v, currency), '']}
                      contentStyle={TOOLTIP_STYLE}
                    />
                    <Legend layout="vertical" align="right" verticalAlign="middle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Charts Row 2: Cost Distribution + Fuel Consumption */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4 animate-slide-up delay-200">
            <Card className="hover:shadow-md transition-shadow duration-300">
              <CardHeader title={t('Cost Distribution')} subtitle={range.label} />
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="amount"
                      nameKey="category"
                      label={({ category, percent }) =>
                        `${category} ${(percent * PCT).toFixed(0)}%`
                      }
                      labelLine={false}
                      className="animate-scale-in"
                    >
                      {expenseBreakdown.map((d, i) => (
                        <Cell key={`cell-${i}`} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => [formatCurrency(v, currency), '']}
                      contentStyle={TOOLTIP_STYLE}
                    />
                    <Legend layout="vertical" align="right" verticalAlign="middle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="hover:shadow-md transition-shadow duration-300">
              <CardHeader title={t('Fuel Consumption (L/100km)')} subtitle={range.label} />
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={fuelConsumptionMonthly.map((d) => ({
                      month: d.month,
                      lpm: d.lpm,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-hair" />
                    <XAxis
                      dataKey="month"
                      tickFormatter={monthLabel}
                      tick={{ fill: 'currentColor', fontSize: TICK_FONT }}
                      axisLine={{ stroke: 'currentColor' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: 'currentColor', fontSize: TICK_FONT }}
                      axisLine={{ stroke: 'currentColor' }}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(v) => [typeof v === 'number' ? `${v.toFixed(1)} L/100km` : t('No data'), '']}
                      labelFormatter={monthLabel}
                      contentStyle={TOOLTIP_STYLE}
                    />
                    <Area
                      type="monotone"
                      dataKey="lpm"
                      name={t('L/100km')}
                      stroke={CHART_COLORS.fuel}
                      fill={CHART_COLORS.fuel}
                      fillOpacity={0.15}
                      strokeWidth={2}
                      connectNulls={false}
                      className="animate-chart-draw"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Charts Row 3: Monthly Stacked Cost Bars */}
          <Card className="mt-4 animate-slide-up delay-300 hover:shadow-md transition-shadow duration-300">
            <CardHeader title={t('Monthly Cost Breakdown (Stacked)')} subtitle={range.label} />
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={monthlyData.map((d) => ({
                    month: d.month,
                    fuel: d.fuel,
                    maintenance: d.maintenance,
                    other: d.other,
                  }))}
                >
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
                  <Bar
                    dataKey="fuel"
                    name={t('Fuel')}
                    fill={CHART_COLORS.fuel}
                    stackId="costs"
                    radius={[BAR_RADIUS, BAR_RADIUS, 0, 0]}
                    className="animate-bar-grow"
                  />
                  <Bar
                    dataKey="maintenance"
                    name={t('Maintenance')}
                    fill={CHART_COLORS.maintenance}
                    stackId="costs"
                    radius={[BAR_RADIUS, BAR_RADIUS, 0, 0]}
                    className="animate-bar-grow"
                  />
                  <Bar
                    dataKey="other"
                    name={t('Other')}
                    fill={CHART_COLORS.other}
                    stackId="costs"
                    radius={[BAR_RADIUS, BAR_RADIUS, 0, 0]}
                    className="animate-bar-grow"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Summary table */}
          <Card className="mt-4">
            <CardHeader title={t('Period Summary')} subtitle={`${range.label} · ${vehicle.name}`} />
            <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div>
                <div className="text-xs text-muted">{t('Total Income')}</div>
                <div className="text-lg font-semibold tabular-nums text-pos">
                  {formatCurrency(a.totalIncome, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Fuel Expenses')}</div>
                <div className="text-lg font-semibold tabular-nums text-accent">
                  {formatCurrency(a.totalFuel, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Maintenance')}</div>
                <div className="text-lg font-semibold tabular-nums text-warn">
                  {formatCurrency(a.totalMaintenance, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Other Expenses')}</div>
                <div className="text-lg font-semibold tabular-nums text-neg">
                  {formatCurrency(a.totalManualExpenses, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Total Expenses')}</div>
                <div className="text-lg font-semibold tabular-nums text-neg">
                  {formatCurrency(a.totalExpenses, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Net Profit')}</div>
                <div className="text-lg font-semibold tabular-nums">
                  {formatCurrency(a.netProfit, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Margin')}</div>
                <div className="text-lg font-semibold tabular-nums">
                  {a.profitMargin === null ? '—' : `${formatNumber(a.profitMargin * PCT)}%`}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Distance')}</div>
                <div className="text-lg font-semibold tabular-nums">{distDisplay}</div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Cost/km')}</div>
                <div className="text-lg font-semibold tabular-nums">
                  {a.costPerKm === null ? '—' : formatCurrency(a.costPerKm, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Income/km')}</div>
                <div className="text-lg font-semibold tabular-nums">
                  {a.incomePerKm === null ? '—' : formatCurrency(a.incomePerKm, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Avg Consumption')}</div>
                <div className="text-lg font-semibold tabular-nums">
                  {a.avgFuelLpm !== null ? `${formatNumber(a.avgFuelLpm)} ${t('L/100km')}` : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">{t('Fuel Records')}</div>
                <div className="text-lg font-semibold tabular-nums">{a.fuelRecords}</div>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
