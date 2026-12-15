import { useMemo, useState } from 'react'
import { Car, Plus } from 'lucide-react'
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
import type { PeriodKey } from '../lib/types'

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: '1m', label: '1 month' },
  { key: '3m', label: '3 months' },
  { key: '6m', label: '6 months' },
  { key: '1y', label: '1 year' },
  { key: 'all', label: 'All time' },
]

const labelFor = (p: PeriodKey) => PERIODS.find((x) => x.key === p)?.label ?? p
const PERCENTAGE_MULTIPLIER = 100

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
  const [period, setPeriod] = useState<PeriodKey>('3m')
  const [isAddVehicleOpen, setIsAddVehicleOpen] = useState(false)

  const currency = settings?.currency ?? 'EGP'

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
        subtitle={`${labelFor(period)} · ${formatDate(todayISO())}`}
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

          {/* Two small cards: cost per km / income per km */}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Kpi
              label={t('Cost per km')}
              value={a.costPerKm === null ? '—' : formatCurrency(a.costPerKm, currency)}
              sub={a.distanceKm === null ? t('Needs ≥2 fuel records') : undefined}
            />
            <Kpi
              label={t('Income per km')}
              value={a.incomePerKm === null ? '—' : formatCurrency(a.incomePerKm, currency)}
              sub={a.distanceKm === null ? t('Needs ≥2 fuel records') : undefined}
            />
          </div>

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
