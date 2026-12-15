import { useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, Car, Fuel, Plus, Trash2, Edit2 } from 'lucide-react'
import { useData } from '../context/data'
import { useToast } from '../components/ui'
import {
  Badge,
  Button,
  Card,
  CardHeader,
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
} from '../components/ui'
import { avgFuelConsumptionLpm, inPeriod, periodStartIso, recordConsumptionLpm } from '../lib/calc'
import { FUEL_TYPES } from '../lib/catalog'
import { downloadCsv, downloadXlsx } from '../lib/exporters'
import { displayDistance, formatDate, formatCurrency, formatNumber, todayISO, unitLabel } from '../lib/format'
import type { FuelRecord, PeriodKey } from '../lib/types'
import { useI18n } from '../context/i18n'

const DECIMAL_PLACES = 2

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: '1m', label: '1 month' },
  { key: '3m', label: '3 months' },
  { key: '6m', label: '6 months' },
  { key: '1y', label: '1 year' },
  { key: 'all', label: 'All time' },
]

const labelFor = (p: PeriodKey) => PERIODS.find((x) => x.key === p)?.label ?? p
const DEFAULT_PERIOD: PeriodKey = '3m'
const ZERO_COST_THRESHOLD = 0
const ZERO_COST_TOLERANCE = 0.01

export function FuelPage({ onGoToVehicle }: { onGoToVehicle: () => void }) {
  const { t } = useI18n()
  const {
    activeVehicle,
    settings,
    loading,
    fuelFor,
    outOfOrderFuel,
    addFuel,
    updateFuel,
    deleteFuel,
  } = useData()
  const { toast } = useToast()

  const currency = settings?.currency ?? 'EGP'
  const unit = settings?.distance_unit ?? 'km'

  const [modalOpen, setModalOpen] = useState(false)
  const [period, setPeriod] = useState<PeriodKey>(DEFAULT_PERIOD)
  const [editingRecord, setEditingRecord] = useState<FuelRecord | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Form state
  const [date, setDate] = useState(todayISO())
  const [odometer, setOdometer] = useState('')
  const [quantityL, setQuantityL] = useState('')
  const [pricePerLitre, setPricePerLitre] = useState('')
  const [totalAmount, setTotalAmount] = useState('')
  const [fullTank, setFullTank] = useState(true)
  const [fuelType, setFuelType] = useState('petrol')
  const [station, setStation] = useState('')
  const [notes, setNotes] = useState('')

  const vehicleId = activeVehicle?.id ?? ''
  const records = useMemo(() => fuelFor(vehicleId), [fuelFor, vehicleId])
  const badOdoIds = useMemo(() => outOfOrderFuel(vehicleId), [outOfOrderFuel, vehicleId])

  // Chronologically ascending for consumption calculation, then mapped per record
  const recordsAsc = useMemo(() => {
    return records.slice().sort((a, b) => {
      const dateA = a.date ?? ''
      const dateB = b.date ?? ''
      if (dateA === dateB) {
        const ca = a.created_at ?? ''
        const cb = b.created_at ?? ''
        return ca.localeCompare(cb)
      }
      return dateA.localeCompare(dateB)
    })
  }, [records])

  // Map each record id to its prev record chronologically for recordConsumptionLpm
  const consumptionMap = useMemo(() => {
    const map = new Map<string, number | null>()
    recordsAsc.forEach((curr, i) => {
      const prev = i > 0 ? recordsAsc[i - 1] : null
      map.set(curr.id, recordConsumptionLpm(prev, curr))
    })
    return map
  }, [recordsAsc])

  // Display records sorted descending by date then created_at
  const recordsDesc = useMemo(() => {
    return records.slice().sort((a, b) => {
      const dateA = a.date ?? ''
      const dateB = b.date ?? ''
      if (dateA === dateB) {
        const ca = a.created_at ?? ''
        const cb = b.created_at ?? ''
        return cb.localeCompare(ca)
      }
      return dateB.localeCompare(dateA)
    })
  }, [records])

  // Display list scoped to the selected period, newest first
  const shownRecords = useMemo(() => {
    const from = periodStartIso(period)
    return recordsDesc.filter((r) => inPeriod(r.date, from))
  }, [recordsDesc, period])

  // Period-scoped hero numbers
  const hero = useMemo(() => {
    const totalCost = shownRecords.reduce((sum, r) => sum + Number(r.total_amount), 0)
    const totalVolume = shownRecords.reduce((sum, r) => sum + Number(r.quantity_l), 0)
    const avgPrice = totalVolume > 0 ? totalCost / totalVolume : 0
    const from = periodStartIso(period)
    const zeroCost = shownRecords.filter(
      (r) => Math.abs(Number(r.total_amount) - ZERO_COST_THRESHOLD) < ZERO_COST_TOLERANCE,
    ).length
    return {
      totalCost,
      totalVolume,
      avgPrice,
      count: shownRecords.length,
      zeroCost,
      avgLpm: avgFuelConsumptionLpm(records, from),
    }
  }, [records, shownRecords, period])

  const openAdd = () => {
    setEditingRecord(null)
    setDate(todayISO())
    setOdometer(activeVehicle ? String(activeVehicle.current_odometer) : '')
    setQuantityL('')
    setPricePerLitre('')
    setTotalAmount('')
    setFullTank(true)
    setFuelType('petrol')
    setStation('')
    setNotes('')
    setModalOpen(true)
  }

  const openEdit = (r: FuelRecord) => {
    setEditingRecord(r)
    setDate(r.date)
    setOdometer(String(r.odometer))
    setQuantityL(String(r.quantity_l))
    setPricePerLitre(r.price_per_litre ? String(r.price_per_litre) : '')
    setTotalAmount(String(r.total_amount))
    setFullTank(r.full_tank)
    setFuelType(r.fuel_type || 'petrol')
    setStation(r.station || '')
    setNotes(r.notes || '')
    setModalOpen(true)
  }

  const handleQtyChange = (val: string) => {
    setQuantityL(val)
    const q = parseFloat(val)
    const p = parseFloat(pricePerLitre)
    if (!isNaN(q) && !isNaN(p) && q > 0 && p > 0) {
      setTotalAmount((q * p).toFixed(DECIMAL_PLACES))
    }
  }

  const handlePriceChange = (val: string) => {
    setPricePerLitre(val)
    const q = parseFloat(quantityL)
    const p = parseFloat(val)
    if (!isNaN(q) && !isNaN(p) && q > 0 && p > 0) {
      setTotalAmount((q * p).toFixed(DECIMAL_PLACES))
    }
  }

  const handleTotalChange = (val: string) => {
    setTotalAmount(val)
    const t = parseFloat(val)
    const q = parseFloat(quantityL)
    if (!isNaN(t) && !isNaN(q) && q > 0 && t > 0) {
      setPricePerLitre((t / q).toFixed(DECIMAL_PLACES))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeVehicle) return
    setBusy(true)

    const payload = {
      vehicle_id: activeVehicle.id,
      date,
      odometer: parseFloat(odometer) || 0,
      quantity_l: parseFloat(quantityL) || 0,
      price_per_litre: pricePerLitre ? parseFloat(pricePerLitre) : 0,
      total_amount: parseFloat(totalAmount) || 0,
      full_tank: fullTank,
      fuel_type: fuelType,
      station: station.trim(),
      notes: notes.trim(),
    }

    let res
    if (editingRecord) {
      res = await updateFuel(editingRecord.id, payload)
    } else {
      res = await addFuel(payload)
    }

    setBusy(false)
    if (res.ok) {
      toast(editingRecord ? t('Fuel record updated') : t('Fuel record added'))
      setModalOpen(false)
    } else {
      toast(res.error, 'error')
    }
  }

  const handleDelete = async () => {
    if (!deletingId) return
    setBusy(true)
    const res = await deleteFuel(deletingId)
    setBusy(false)
    if (res.ok) {
      toast(t('Fuel record deleted'))
      setDeletingId(null)
    } else {
      toast(res.error, 'error')
    }
  }

  const exportSpec = useMemo(() => {
    return {
      entity: 'Fuel Records',
      headers: [
        'Date',
        `Odometer (${unitLabel(unit)})`,
        'Litres',
        `Price/L (${currency})`,
        `Total (${currency})`,
        'Full Tank',
        'Fuel Type',
        'Station',
        'Notes',
      ],
      rows: recordsDesc.map((r) => [
        r.date,
        r.odometer,
        r.quantity_l,
        r.price_per_litre || '',
        r.total_amount,
        r.full_tank ? 'Yes' : 'No',
        r.fuel_type,
        r.station || '',
        r.notes || '',
      ]),
    }
  }, [recordsDesc, unit, currency])

  if (!activeVehicle) {
    return (
      <>
        <PageHeader title={t('Fuel Records')} subtitle={t('Track your fill-ups and fuel economy')} />
        <EmptyState
          icon={Car}
          title={t('No vehicle selected')}
          description={t('Add or select a vehicle to log fuel records.')}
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
        title={t('Fuel Records')}
        subtitle={`${t(labelFor(period))} · ${t('Fill-ups and efficiency for')} ${activeVehicle.name}`}
        actions={
          <>
            <Tabs tabs={PERIODS.map((p) => ({ ...p, label: t(p.label) }))} value={period} onChange={(k) => setPeriod(k as PeriodKey)} />
            <ExportButtons
              hasRows={records.length > 0}
              entity="Fuel Records"
              onCsv={() => downloadCsv(exportSpec)}
              onXlsx={() => downloadXlsx(exportSpec)}
            />
            <Button onClick={openAdd}>
              <Plus className="size-4" /> {t('Add Fuel Record')}
            </Button>
          </>
        }
      />

      {/* Hero — fuel spend for the period */}
      <Card className="animate-slide-up">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted">{t('Fuel spent')} · {t(labelFor(period))}</p>
            <p className="mt-1 text-4xl font-display font-extrabold tracking-tight tabular-nums text-fuel">
              {formatCurrency(hero.totalCost, currency)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2 text-end text-xs text-muted">
            <span className="tabular-nums">
              {formatNumber(hero.totalVolume)} L · {hero.count} {t('fill-ups logged')}
            </span>
            {hero.avgLpm !== null ? (
              <span className="tabular-nums">
                {t('Avg consumption')} {formatNumber(hero.avgLpm)} L/100km
              </span>
            ) : (
              <span>{t('Needs ≥2 full-tank fills')}</span>
            )}
          </div>
        </div>
      </Card>

      {hero.zeroCost > 0 && (
        <div className="mt-3 rounded-card bg-warnSoft px-4 py-3 text-sm font-medium text-warn">
          {hero.zeroCost} {t('fill-up(s) logged with a zero cost — check their totals.')}
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Kpi
          label={t('Avg price per litre')}
          value={hero.avgPrice > 0 ? formatCurrency(hero.avgPrice, currency) : '—'}
          sub={t('Across period records')}
          icon={Fuel}
          tone="neutral"
        />
        <Kpi
          label={t('Total fuel volume')}
          value={`${formatNumber(hero.totalVolume)} L`}
          sub={t('Litres filled')}
          icon={Fuel}
          tone="neutral"
        />
        <Kpi
          label={t('Latest Odometer')}
          value={displayDistance(Number(activeVehicle.current_odometer), unit)}
          sub={t('Current vehicle reading')}
          icon={Fuel}
          tone="pos"
        />
      </div>

      {loading && (
        <Card className="mt-4">
          <div className="py-6 text-center text-sm text-muted">{t('Loading fuel records…')}</div>
        </Card>
      )}
      {!loading && records.length === 0 && (
        <EmptyState
          className="mt-4"
          icon={Fuel}
          title={t('No fuel records yet')}
          description={t('Log your first fill-up to start tracking distance and fuel consumption.')}
          action={
            <Button onClick={openAdd}>
              <Plus className="size-4" /> {t('Log first fill-up')}
            </Button>
          }
        />
      )}
      {!loading && records.length > 0 && (
        <>
          {shownRecords.length === 0 && (
            <Card className="mt-4">
              <p className="text-sm text-muted">{t('No fill-ups in this period.')}</p>
            </Card>
          )}
          {shownRecords.length > 0 && (
            <Card className="mt-4 overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-hair bg-surface2 text-xs font-semibold uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-4 py-3">{t('Date')}</th>
                      <th className="px-4 py-3">{t('Odometer')}</th>
                      <th className="px-4 py-3">{t('Quantity')}</th>
                      <th className="px-4 py-3">{t('Price / L')}</th>
                      <th className="px-4 py-3">{t('Total')}</th>
                      <th className="px-4 py-3">{t('Consumption')}</th>
                      <th className="px-4 py-3">{t('Type / Station')}</th>
                      <th className="px-4 py-3 text-right">{t('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hair">
                    {shownRecords.map((r) => {
                      const isBadOdo = badOdoIds.has(r.id)
                      const lpm = consumptionMap.get(r.id)
                      const isZeroCost =
                        Math.abs(Number(r.total_amount) - ZERO_COST_THRESHOLD) < ZERO_COST_TOLERANCE
                      return (
                        <tr key={r.id} className="hover:bg-surface2/50 transition-colors">
                          <td className="whitespace-nowrap px-4 py-3 font-medium text-ink">
                            {formatDate(r.date)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">
                            <div className="flex items-center gap-1.5">
                              {displayDistance(r.odometer, unit)}
                              {isBadOdo ? (
                                <span
                                  title={t('Out of order odometer reading (lower than previous reading)')}
                                  className="inline-flex items-center text-warn"
                                >
                                  <AlertCircle className="size-4" />
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">
                            {formatNumber(r.quantity_l)} L
                            {r.full_tank ? (
                              <Badge tone="pos" className="ms-2 text-[10px]">
                                {t('Full')}
                              </Badge>
                            ) : null}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">
                            {r.price_per_litre ? formatCurrency(r.price_per_litre, currency) : '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-ink">
                            {formatCurrency(r.total_amount, currency)}
                            {isZeroCost ? (
                              <Badge tone="warn" className="ms-2 text-[10px]">
                                {t('Cost not set')}
                              </Badge>
                            ) : null}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">
                            {lpm !== null && lpm !== undefined ? (
                              <span className="font-medium text-fuel">
                                {formatNumber(lpm)} L/100km
                              </span>
                            ) : (
                              <span className="text-faint">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted">
                            <div className="capitalize font-medium text-ink">
                              {r.fuel_type ? r.fuel_type : t('Petrol')}
                            </div>
                            {r.station ? (
                              <div className="text-muted">{r.station}</div>
                            ) : null}
                            {r.notes ? (
                              <div className="text-[11px] text-faint truncate max-w-[150px]">
                                {r.notes}
                              </div>
                            ) : null}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEdit(r)}
                                title={t('Edit record')}
                              >
                                <Edit2 className="size-3.5 text-muted" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDeletingId(r.id)}
                                title={t('Delete record')}
                              >
                                <Trash2 className="size-3.5 text-neg" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      {/* Modal Add/Edit */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRecord ? t('Edit Fuel Record') : t('Log Fuel Fill-Up')}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Date')}>
              <Input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
            <Field label={`${t('Odometer')} (${unitLabel(unit)})`}>
              <Input
                type="number"
                required
                min={0}
                step="any"
                value={odometer}
                onChange={(e) => setOdometer(e.target.value)}
                placeholder="e.g. 145000"
              />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Field label={t('Litres (L)')}>
              <Input
                type="number"
                required
                min={0}
                step="any"
                value={quantityL}
                onChange={(e) => handleQtyChange(e.target.value)}
                placeholder="40"
              />
            </Field>
            <Field label={`${t('Price/L')} (${currency})`}>
              <Input
                type="number"
                min={0}
                step="any"
                value={pricePerLitre}
                onChange={(e) => handlePriceChange(e.target.value)}
                placeholder="12.5"
              />
            </Field>
            <Field label={`${t('Total')} (${currency})`}>
              <Input
                type="number"
                required
                min={0}
                step="any"
                value={totalAmount}
                onChange={(e) => handleTotalChange(e.target.value)}
                placeholder="500"
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Fuel Type')}>
              <Select value={fuelType} onChange={(e) => setFuelType(e.target.value)}>
                {FUEL_TYPES.map((type) => {
                  const label = type.charAt(0).toUpperCase() + type.slice(1)
                  return (
                    <option key={type} value={type} className="capitalize">
                      {t(label)}
                    </option>
                  )
                })}
              </Select>
            </Field>
            <Field label={t('Gas Station (Optional)')}>
              <Input
                value={station}
                onChange={(e) => setStation(e.target.value)}
                placeholder={t('e.g. Shell, Mobil')}
              />
            </Field>
          </div>

          <label className="flex items-center gap-2 pt-1 cursor-pointer select-none text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={fullTank}
              onChange={(e) => setFullTank(e.target.checked)}
              className="size-4 rounded border-hair text-accent focus:ring-accent/40"
            />
            {t('Filled to full tank (needed for accurate consumption calc)')}
          </label>

          <Field label={t('Notes (Optional)')}>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('Any extra details...')}
              className="min-h-16 text-xs"
            />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={busy}
            >
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={busy}>
              {editingRecord ? t('Save Changes') : t('Add Record')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingId)}
        onClose={() => setDeletingId(null)}
        onConfirm={handleDelete}
        loading={busy}
        title={t('Delete Fuel Record')}
        body={t('Are you sure you want to delete this fuel record? This action cannot be undone.')}
      />
    </>
  )
}
