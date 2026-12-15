import { useMemo, useState, type FormEvent } from 'react'
import { Plus, Trash2, Edit2, Wallet, ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react'
import { useData } from '../context/data'
import { useI18n } from '../context/i18n'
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
import { INCOME_SOURCES, incomeLabel } from '../lib/catalog'
import { downloadCsv, downloadXlsx } from '../lib/exporters'
import { formatCurrency, formatNumber, formatDate, todayISO } from '../lib/format'
import { distanceDriven, inPeriod, periodStartIso } from '../lib/calc'
import type { IncomeRecord, IncomeSource, PeriodKey } from '../lib/types'

// Warn when there are fewer than ~1 income record per 100 km driven.
const KM_PER_INCOME_RECORD = 100

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: '1m', label: '1 month' },
  { key: '3m', label: '3 months' },
  { key: '6m', label: '6 months' },
  { key: '1y', label: '1 year' },
  { key: 'all', label: 'All time' },
]

export function IncomePage({ onGoToVehicle }: { onGoToVehicle: () => void }) {
  const {
    activeVehicle,
    settings,
    loading,
    incomeFor,
    fuelFor,
    addIncome,
    updateIncome,
    deleteIncome,
  } = useData()
  const { toast } = useToast()
  const { t } = useI18n()

  const currency = settings?.currency ?? 'EGP'
  const vehicleId = activeVehicle?.id ?? ''

  const periodLabel = (p: PeriodKey) => t(PERIODS.find((x) => x.key === p)?.label ?? p)
  const periodTabs = PERIODS.map((p) => ({ ...p, label: t(p.label) }))

  const [period, setPeriod] = useState<PeriodKey>('3m')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<IncomeRecord | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Form state
  const [date, setDate] = useState(todayISO())
  const [source, setSource] = useState<IncomeSource>('uber')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')

  const records = useMemo(() => incomeFor(vehicleId), [incomeFor, vehicleId])

  const recordsInPeriod = useMemo(() => {
    const from = periodStartIso(period)
    return records.filter((r) => inPeriod(r.date, from))
  }, [records, period])

  // Distance driven in the period (0 when fewer than 2 fuel records)
  const distanceKm = useMemo(
    () => distanceDriven(fuelFor(vehicleId), periodStartIso(period)),
    [fuelFor, vehicleId, period]
  )

  // Sparse-entry rule: fewer than ~1 record per 100 km driven.
  const recordsInPeriodCount = recordsInPeriod.length
  const expectedRecords = Math.ceil(distanceKm / KM_PER_INCOME_RECORD)
  const isSparse =
    distanceKm > 0 && recordsInPeriodCount < expectedRecords

  const recordsBySource = useMemo(() => {
    const map = new Map<IncomeSource, IncomeRecord[]>()
    INCOME_SOURCES.forEach((s) => map.set(s.value, []))
    recordsInPeriod.forEach((r) => {
      const arr = map.get(r.source) ?? []
      arr.push(r)
      map.set(r.source, arr)
    })
    return map
  }, [recordsInPeriod])

  const totalsBySource = useMemo(() => {
    const map = new Map<IncomeSource, number>()
    INCOME_SOURCES.forEach((s) => map.set(s.value, 0))
    recordsInPeriod.forEach((r) => {
      map.set(r.source, (map.get(r.source) ?? 0) + Number(r.amount))
    })
    return map
  }, [recordsInPeriod])

  const totalIncome = useMemo(
    () => recordsInPeriod.reduce((sum, r) => sum + Number(r.amount), 0),
    [recordsInPeriod]
  )

  const openAdd = () => {
    setEditingRecord(null)
    setDate(todayISO())
    setSource('uber')
    setDescription('')
    setAmount('')
    setNotes('')
    setModalOpen(true)
  }

  const openEdit = (r: IncomeRecord) => {
    setEditingRecord(r)
    setDate(r.date)
    setSource(r.source)
    setDescription(r.description)
    setAmount(String(r.amount))
    setNotes(r.notes || '')
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeVehicle) return
    setBusy(true)

    const payload = {
      vehicle_id: activeVehicle.id,
      date,
      source,
      description: description.trim(),
      amount: parseFloat(amount) || 0,
      notes: notes.trim(),
    }

    let res
    if (editingRecord) {
      res = await updateIncome(editingRecord.id, payload)
    } else {
      res = await addIncome(payload)
    }

    setBusy(false)
    if (res.ok) {
      toast(editingRecord ? t('Income record updated') : t('Income record added'))
      setModalOpen(false)
    } else {
      toast(res.error, 'error')
    }
  }

  const handleDelete = async () => {
    if (!deletingId) return
    setBusy(true)
    const res = await deleteIncome(deletingId)
    setBusy(false)
    if (res.ok) {
      toast(t('Income record deleted'))
      setDeletingId(null)
    } else {
      toast(res.error, 'error')
    }
  }

  const exportSpec = useMemo(() => {
    return {
      entity: t('Income Records'),
      headers: [
        t('Date'),
        t('Source'),
        t('Description'),
        `Amount (${currency})`,
        t('Notes'),
      ],
      rows: recordsInPeriod
        .slice()
        .sort((a, b) => {
          const dateA = a.date ?? '';
          const dateB = b.date ?? '';
          return dateB.localeCompare(dateA);
        })
        .map((r) => [
          r.date,
          incomeLabel(r.source),
          r.description,
          r.amount,
          r.notes || '',
        ]),
    }
  }, [recordsInPeriod, currency])

  if (!activeVehicle) {
    return (
      <>
        <PageHeader title={t('Income')} subtitle={t('Track earnings by vehicle')} />
        <EmptyState
          icon={Wallet}
          title={t('No vehicle selected')}
          description={t('Add or select a vehicle to log income records.')}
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
        title={t('Income')}
        subtitle={`${t('Earnings for')} ${activeVehicle.name} · ${periodLabel(period)}`}
        actions={
          <>
            <Tabs tabs={periodTabs} value={period} onChange={(k) => setPeriod(k as PeriodKey)} />
            <ExportButtons
              hasRows={recordsInPeriod.length > 0}
              entity={t('Income Records')}
              onCsv={() => downloadCsv(exportSpec)}
              onXlsx={() => downloadXlsx(exportSpec)}
            />
            <Button onClick={openAdd}>
              <Plus className="size-4" /> {t('Add Income')}
            </Button>
          </>
        }
      />

      {/* Hero — total income for the period */}
      <Card className="animate-slide-up">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted">
              {t('Income earned')} · {periodLabel(period)}
            </p>
            <p className="mt-1 text-4xl font-display font-extrabold tracking-tight tabular-nums text-pos">
              {formatCurrency(totalIncome, currency)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 text-end text-xs text-muted">
            <span className="tabular-nums">
              {formatNumber(recordsInPeriodCount)} {t('records logged')}
            </span>
            {distanceKm > 0 && (
              <span className="tabular-nums">
                {formatNumber(distanceKm)} {t('km driven')}
              </span>
            )}
          </div>
        </div>
      </Card>

      {isSparse && (
        <div className="mt-3 rounded-card bg-warnSoft px-4 py-3 text-sm font-medium text-warn">
          {t('Low income logging')} · {formatNumber(distanceKm)} {t('km driven')} ·{' '}
          {formatNumber(recordsInPeriodCount)} {t('records')}
        </div>
      )}

      {/* Per-source breakdown */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label={t('Uber')}
          value={formatCurrency(totalsBySource.get('uber') ?? 0, currency)}
          sub={`${(recordsBySource.get('uber') ?? []).length} ${t('rides')}`}
          icon={ArrowUpRight}
          tone="accent"
        />
        <Kpi
          label={t('InDrive')}
          value={formatCurrency(totalsBySource.get('indrive') ?? 0, currency)}
          sub={`${(recordsBySource.get('indrive') ?? []).length} ${t('rides')}`}
          icon={ArrowUpRight}
          tone="neutral"
        />
        <Kpi
          label={t('Other sources')}
          value={
            formatCurrency(
              (totalsBySource.get('freelance') ?? 0) +
                (totalsBySource.get('delivery') ?? 0) +
                (totalsBySource.get('other') ?? 0),
              currency
            )
          }
          sub={t('Freelance + Delivery + Other')}
          icon={ArrowUpRight}
          tone="warn"
        />
      </div>

      {loading && (
        <Card className="mt-4">
          <div className="py-6 text-center text-sm text-muted">{t('Loading income records…')}</div>
        </Card>
      )}
      {!loading && recordsInPeriod.length === 0 && (
        <EmptyState
          className="mt-4"
          icon={Wallet}
          title={t('No income records yet')}
          description={t('Log your first earnings to start tracking income by source.')}
          action={
            <Button onClick={openAdd}>
              <Plus className="size-4" /> {t('Log first income')}
            </Button>
          }
        />
      )}
      {!loading && recordsInPeriod.length > 0 && (
        <Card className="mt-4 overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-hair bg-surface2 text-xs font-semibold uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">{t('Date')}</th>
                  <th className="px-4 py-3">{t('Source')}</th>
                  <th className="px-4 py-3">{t('Description')}</th>
                  <th className="px-4 py-3">{t('Amount')}</th>
                  <th className="px-4 py-3">{t('Notes')}</th>
                  <th className="px-4 py-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hair">
                {recordsInPeriod
                  .slice()
                  .sort((a, b) => {
                    const dateA = a.date ?? '';
                    const dateB = b.date ?? '';
                    return dateB.localeCompare(dateA);
                  })
                  .map((r) => (
                    <tr
                      key={r.id}
                      className="hover:bg-surface2/50 transition-colors"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-ink">
                        {formatDate(r.date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge tone="accent">{incomeLabel(r.source)}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted">
                        {r.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-pos">
                        {formatCurrency(r.amount, currency)}
                      </td>
                      <td className="px-4 py-3 text-xs text-faint truncate max-w-[150px]">
                        {r.notes || '—'}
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
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Source breakdown */}
      <Card className="mt-4">
        <CardHeader title={t('Income by source')} subtitle={`${periodLabel(period)} · ${activeVehicle.name}`} />
        <div className="space-y-2">
          {INCOME_SOURCES.map((s) => {
            const srcRecords = recordsBySource.get(s.value) ?? []
            const srcTotal = totalsBySource.get(s.value) ?? 0
            if (srcRecords.length === 0) return null
            return (
              <div
                key={s.value}
                className="flex items-center justify-between gap-4 p-3 rounded-cardsm bg-surface2/50"
              >
                <div className="flex items-center gap-3">
                  <Badge tone="accent">{s.label}</Badge>
                  <span className="text-sm text-muted">
                    {srcRecords.length} {t('record')}{srcRecords.length !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="font-semibold tabular-nums text-pos">
                  {formatCurrency(srcTotal, currency)}
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Modal Add/Edit */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRecord ? t('Edit Income Record') : t('Log Income')}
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
            <Field label={t('Source')}>
              <Select value={source} onChange={(e) => setSource(e.target.value as IncomeSource)}>
                {INCOME_SOURCES.map((s) => (
                  <option key={s.value} value={s.value} className="capitalize">
                    {t(s.label)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label={t('Description')}>
            <Input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('e.g. Morning shift earnings')}
            />
          </Field>

          <Field label={`Amount (${currency})`}>
            <Input
              type="number"
              required
              min={0}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="150"
            />
          </Field>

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
        title={t('Delete Income Record')}
        body={t('Are you sure you want to delete this income record? This action cannot be undone.')}
      />
    </>
  )
}