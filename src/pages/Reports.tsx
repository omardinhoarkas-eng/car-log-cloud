import { useMemo, useState, useEffect } from 'react'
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
  Kpi,
  PageHeader,
  Tabs,
} from '../components/ui'
import { computeAggregates, periodStartIso } from '../lib/calc'
import {
  displayDistance,
  formatCurrency,
  formatDate,
  formatNumber,
  todayISO,
  unitLabel,
} from '../lib/format'
import type { PeriodKey } from '../lib/types'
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

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: '1m', label: '1 month' },
  { key: '3m', label: '3 months' },
  { key: '6m', label: '6 months' },
  { key: '1y', label: '1 year' },
  { key: 'all', label: 'All time' },
]

const labelFor = (p: PeriodKey) => PERIODS.find((x) => x.key === p)?.label ?? p

const CHART_COLORS = {
  income: '#22c55e',
  fuel: '#3b82f6',
  maintenance: '#f59e0b',
  other: '#ef4444',
}

const SOURCE_COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6']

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

  const [period, setPeriod] = useState<PeriodKey>('3m')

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

  const vehicle = activeVehicle

  // Monthly data for charts
  const monthlyData = useMemo(() => {
    if (!data) return []
    const from = periodStartIso(period)
    const months: { month: string; income: number; fuel: number; maintenance: number; other: number }[] = []

    const startDate = new Date(from)
    const endDate = new Date()
    let current = new Date(startDate.getFullYear(), startDate.getMonth(), 1)

    while (current <= endDate) {
      const monthKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`
      const nextMonth = new Date(current.getFullYear(), current.getMonth() + 1, 1)
      const nextMonthKey = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`

      const monthIncome = data.income
        .filter((r) => r.date >= monthKey && r.date < nextMonthKey)
        .reduce((s, r) => s + Number(r.amount), 0)

      const monthFuel = data.fuel
        .filter((r) => r.date >= monthKey && r.date < nextMonthKey)
        .reduce((s, r) => s + Number(r.total_amount), 0)

      const monthMaintenance = data.maintenance
        .filter((r) => r.date >= monthKey && r.date < nextMonthKey)
        .reduce((s, r) => s + Number(r.cost), 0)

      const monthOther = data.expenses
        .filter((r) => r.date >= monthKey && r.date < nextMonthKey)
        .reduce((s, r) => s + Number(r.amount), 0)

      months.push({
        month: monthKey,
        income: monthIncome,
        fuel: monthFuel,
        maintenance: monthMaintenance,
        other: monthOther,
      })

      current = nextMonth
    }
    return months
  }, [data, period])

  // Income by source
  const incomeBySource = useMemo(() => {
    if (!data) return []
    const from = periodStartIso(period)
    const sourceTotals: Record<string, number> = {}
    data.income
      .filter((r) => r.date >= from && r.date <= todayISO())
      .forEach((r) => {
        sourceTotals[r.source] = (sourceTotals[r.source] || 0) + Number(r.amount)
      })
    return Object.entries(sourceTotals).map(([source, amount]) => ({
      source,
      amount,
    }))
  }, [data, period])

  // Expense breakdown
  const expenseBreakdown = useMemo(() => {
    if (!data) return []
    const from = periodStartIso(period)
    let fuel = 0
    let maintenance = 0
    let other = 0

    data.fuel
      .filter((r) => r.date >= from && r.date <= todayISO())
      .forEach((r) => {
        fuel += Number(r.total_amount)
      })

    data.maintenance
      .filter((r) => r.date >= from && r.date <= todayISO())
      .forEach((r) => {
        maintenance += Number(r.cost)
      })

    data.expenses
      .filter((r) => r.date >= from && r.date <= todayISO())
      .forEach((r) => {
        other += Number(r.amount)
      })

    return [
      { category: t('Fuel'), amount: fuel, color: CHART_COLORS.fuel },
      { category: t('Maintenance'), amount: maintenance, color: CHART_COLORS.maintenance },
      { category: t('Other'), amount: other, color: CHART_COLORS.other },
    ].filter((d) => d.amount > 0)
  }, [data, period, t])

  // Fuel consumption monthly
  const fuelConsumptionMonthly = useMemo(() => {
    if (!data) return []
    const from = periodStartIso(period)
    const months: { month: string; lpm: number | null }[] = []

    const startDate = new Date(from)
    const endDate = new Date()
    let current = new Date(startDate.getFullYear(), startDate.getMonth(), 1)

    while (current <= endDate) {
      const monthKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}`
      const nextMonth = new Date(current.getFullYear(), current.getMonth() + 1, 1)
      const nextMonthKey = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`

      const monthFuel = data.fuel
        .filter((r) => r.date >= monthKey && r.date < nextMonthKey)
        .filter((r) => Number(r.full_tank) && Number(r.quantity_l) > 0)
        .sort((a, b) => {
          const dateA = a.date ?? '';
          const dateB = b.date ?? '';
          return dateA.localeCompare(dateB);
        })

      let lpm: number | null = null
      if (monthFuel.length >= 2) {
        let litres = 0
        let km = 0
        for (let i = 1; i < monthFuel.length; i++) {
          litres += Number(monthFuel[i].quantity_l)
          const span = Number(monthFuel[i].odometer) - Number(monthFuel[i - 1].odometer)
          km += span > 0 ? span : 0
        }
        if (km > 0) lpm = (litres / km) * 100
      }

      months.push({ month: monthKey, lpm })
      current = nextMonth
    }
    return months
  }, [data, period])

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
          subtitle={`${vehicle.name} · ${t(labelFor(period))}`}
          actions={
            <>
              <Tabs tabs={PERIODS.map((p) => ({ ...p, label: t(p.label) }))} value={period} onChange={(k) => setPeriod(k as PeriodKey)} />
              <Button variant="outline" size="sm" onClick={onGoToVehicle}>
                <ChevronDown className="size-3.5" /> {t('Change vehicle')}
              </Button>
              <Button variant="secondary" onClick={handlePrint}>
                <Printer className="size-3.5 me-1.5" /> {t('Print')}
              </Button>
            </>
          }
        />
      </div>

      <div className="print-only mb-4 text-center">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
          {vehicle.name} — {t('Report')}
        </h1>
        <p className="text-zinc-500 dark:text-zinc-400">
          {t(labelFor(period))} · {t('Generated')} {formatDate(todayISO())}
        </p>
      </div>

      {loading ? (
        <Card className="mt-4">
          <div className="py-6 text-center text-sm text-zinc-500 animate-pulse-soft">{t('Loading reports…')}</div>
        </Card>
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 mt-4 animate-slide-up">
            <Kpi
              className="hover:scale-[1.02] transition-transform duration-300 spring"
              label={t('Distance')}
              value={distDisplay}
              sub={a.fuelRecords > 0 ? `${a.fuelRecords} ${t('fuel records')}` : t('No fuel records')}
              icon={ChevronDown}
              tone="indigo"
            />
            <Kpi
              className="hover:scale-[1.02] transition-transform duration-300 spring"
              label={t('Income')}
              value={formatCurrency(a.totalIncome, currency)}
              sub={t('Total earnings')}
              icon={ChevronUp}
              tone="green"
            />
            <Kpi
              className="hover:scale-[1.02] transition-transform duration-300 spring"
              label={t('Expenses')}
              value={formatCurrency(a.totalExpenses, currency)}
              sub={`Fuel ${formatCurrency(a.totalFuel, currency)} · ${t('Maint')} ${formatCurrency(a.totalMaintenance, currency)}`}
              icon={ChevronDown}
              tone="red"
            />
            <Kpi
              className="hover:scale-[1.02] transition-transform duration-300 spring"
              label={t('Net Profit')}
              value={formatCurrency(a.netProfit, currency)}
              sub={
                a.profitMargin === null
                  ? t('No income')
                  : `${t('Margin')} ${formatNumber(a.profitMargin * 100)}%`
              }
              icon={ChevronUp}
              tone={a.netProfit >= 0 ? 'green' : 'amber'}
            />
            <Kpi
              className="hover:scale-[1.02] transition-transform duration-300 spring"
              label={t('Cost/km')}
              value={a.costPerKm === null ? '—' : formatCurrency(a.costPerKm, currency)}
              sub={a.distanceKm === null ? t('Needs ≥2 fuel records') : undefined}
              icon={ChevronDown}
              tone="neutral"
            />
          </div>

          {/* Secondary KPI Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 mt-3 animate-slide-up delay-75">
            <Kpi
              className="hover:scale-[1.02] transition-transform duration-300 spring"
              label={t('Income/km')}
              value={a.incomePerKm === null ? '—' : formatCurrency(a.incomePerKm, currency)}
              sub={a.distanceKm === null ? t('Needs ≥2 fuel records') : undefined}
              icon={ChevronUp}
              tone="blue"
            />
            <Kpi
              className="hover:scale-[1.02] transition-transform duration-300 spring"
              label={t('Avg Consumption')}
              value={a.avgFuelLpm !== null ? `${formatNumber(a.avgFuelLpm)} ${t('L/100km')}` : '—'}
              sub={t('Full-tank method')}
              icon={ChevronDown}
              tone="amber"
            />
            <Kpi
              className="hover:scale-[1.02] transition-transform duration-300 spring"
              label={t('Fuel Cost')}
              value={formatCurrency(a.totalFuel, currency)}
              sub={`${a.fuelRecords} ${t('fills')}`}
              icon={ChevronDown}
              tone="blue"
            />
            <Kpi
              className="hover:scale-[1.02] transition-transform duration-300 spring"
              label={t('Maintenance')}
              value={formatCurrency(a.totalMaintenance, currency)}
              sub={`${data!.maintenance.filter((m) => m.date >= periodStartIso(period)).length} ${t('services')}`}
              icon={ChevronDown}
              tone="amber"
            />
          </div>

          {/* Charts Row 1: Monthly Income vs Expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4 animate-slide-up delay-150">
            <Card className="hover:shadow-md transition-shadow duration-300">
              <CardHeader title={t('Monthly Income vs Expenses')} subtitle={t(labelFor(period))} />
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
                    <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
                    <XAxis
                      dataKey="month"
                      tickFormatter={(v) => {
                        const [y, m] = v.split('-')
                        return `${m}/${y.slice(2)}`
                      }}
                      tick={{ fill: 'currentColor', fontSize: 11 }}
                      axisLine={{ stroke: 'currentColor' }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => formatCurrency(v, currency)}
                      tick={{ fill: 'currentColor', fontSize: 11 }}
                      axisLine={{ stroke: 'currentColor' }}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(v: number) => [formatCurrency(v, currency), '']}
                      labelFormatter={(v) => {
                        const [y, m] = v.split('-')
                        return `${m}/${y.slice(2)}`
                      }}
                      contentStyle={{
                        backgroundColor: 'var(--card)',
                        border: '1px solid var(--border)',
                        borderRadius: '8px',
                      }}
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
                      radius={[4, 4, 0, 0]}
                      className="animate-bar-grow"
                    />
                    <Bar
                      dataKey="maintenance"
                      name={t('Maintenance')}
                      fill={CHART_COLORS.maintenance}
                      fillOpacity={0.6}
                      radius={[4, 4, 0, 0]}
                      className="animate-bar-grow"
                    />
                    <Bar
                      dataKey="other"
                      name={t('Other')}
                      fill={CHART_COLORS.other}
                      fillOpacity={0.6}
                      radius={[4, 4, 0, 0]}
                      className="animate-bar-grow"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Charts Row 1: Income by Source Pie */}
            <Card className="hover:shadow-md transition-shadow duration-300">
              <CardHeader title={t('Income by Source')} subtitle={t(labelFor(period))} />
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
                        `${source.charAt(0).toUpperCase() + source.slice(1)} ${(percent * 100).toFixed(0)}%`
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
                      contentStyle={{
                        backgroundColor: 'var(--card)',
                        border: '1px solid var(--border)',
                        borderRadius: '8px',
                      }}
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
              <CardHeader title={t('Cost Distribution')} subtitle={t(labelFor(period))} />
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
                        `${category} ${(percent * 100).toFixed(0)}%`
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
                      contentStyle={{
                        backgroundColor: 'var(--card)',
                        border: '1px solid var(--border)',
                        borderRadius: '8px',
                      }}
                    />
                    <Legend layout="vertical" align="right" verticalAlign="middle" />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="hover:shadow-md transition-shadow duration-300">
              <CardHeader title={t('Fuel Consumption (L/100km)')} subtitle={t(labelFor(period))} />
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={fuelConsumptionMonthly.map((d) => ({
                      month: d.month,
                      lpm: d.lpm,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
                    <XAxis
                      dataKey="month"
                      tickFormatter={(v) => {
                        const [y, m] = v.split('-')
                        return `${m}/${y.slice(2)}`
                      }}
                      tick={{ fill: 'currentColor', fontSize: 11 }}
                      axisLine={{ stroke: 'currentColor' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: 'currentColor', fontSize: 11 }}
                      axisLine={{ stroke: 'currentColor' }}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(v) => [typeof v === 'number' ? `${v.toFixed(1)} L/100km` : t('No data'), '']}
                      labelFormatter={(v) => {
                        const [y, m] = v.split('-')
                        return `${m}/${y.slice(2)}`
                      }}
                      contentStyle={{
                        backgroundColor: 'var(--card)',
                        border: '1px solid var(--border)',
                        borderRadius: '8px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="lpm"
                      name={t('L/100km')}
                      stroke={CHART_COLORS.income}
                      fill={CHART_COLORS.income}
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
            <CardHeader title={t('Monthly Cost Breakdown (Stacked)')} subtitle={t(labelFor(period))} />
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
                  <CartesianGrid strokeDasharray="3 3" className="stroke-zinc-200 dark:stroke-zinc-800" />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(v) => {
                      const [y, m] = v.split('-')
                      return `${m}/${y.slice(2)}`
                    }}
                    tick={{ fill: 'currentColor', fontSize: 11 }}
                    axisLine={{ stroke: 'currentColor' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCurrency(v, currency)}
                    tick={{ fill: 'currentColor', fontSize: 11 }}
                    axisLine={{ stroke: 'currentColor' }}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(v: number) => [formatCurrency(v, currency), '']}
                    labelFormatter={(v) => {
                      const [y, m] = v.split('-')
                      return `${m}/${y.slice(2)}`
                    }}
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="fuel"
                    name={t('Fuel')}
                    fill={CHART_COLORS.fuel}
                    stackId="costs"
                    radius={[4, 4, 0, 0]}
                    className="animate-bar-grow"
                  />
                  <Bar
                    dataKey="maintenance"
                    name={t('Maintenance')}
                    fill={CHART_COLORS.maintenance}
                    stackId="costs"
                    radius={[4, 4, 0, 0]}
                    className="animate-bar-grow"
                  />
                  <Bar
                    dataKey="other"
                    name={t('Other')}
                    fill={CHART_COLORS.other}
                    stackId="costs"
                    radius={[4, 4, 0, 0]}
                    className="animate-bar-grow"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Summary table */}
          <Card className="mt-4">
            <CardHeader title={t('Period Summary')} subtitle={`${t(labelFor(period))} · ${vehicle.name}`} />
            <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Total Income')}</div>
                <div className="text-lg font-semibold tabular-nums text-green-600 dark:text-green-400">
                  {formatCurrency(a.totalIncome, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Fuel Expenses')}</div>
                <div className="text-lg font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                  {formatCurrency(a.totalFuel, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Maintenance')}</div>
                <div className="text-lg font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                  {formatCurrency(a.totalMaintenance, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Other Expenses')}</div>
                <div className="text-lg font-semibold tabular-nums text-red-600 dark:text-red-400">
                  {formatCurrency(a.totalManualExpenses, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Total Expenses')}</div>
                <div className="text-lg font-semibold tabular-nums text-red-600 dark:text-red-400">
                  {formatCurrency(a.totalExpenses, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Net Profit')}</div>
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
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Distance')}</div>
                <div className="text-lg font-semibold tabular-nums">{distDisplay}</div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Cost/km')}</div>
                <div className="text-lg font-semibold tabular-nums">
                  {a.costPerKm === null ? '—' : formatCurrency(a.costPerKm, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Income/km')}</div>
                <div className="text-lg font-semibold tabular-nums">
                  {a.incomePerKm === null ? '—' : formatCurrency(a.incomePerKm, currency)}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Avg Consumption')}</div>
                <div className="text-lg font-semibold tabular-nums">
                  {a.avgFuelLpm !== null ? `${formatNumber(a.avgFuelLpm)} ${t('L/100km')}` : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">{t('Fuel Records')}</div>
                <div className="text-lg font-semibold tabular-nums">{a.fuelRecords}</div>
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}