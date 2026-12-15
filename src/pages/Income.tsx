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
import type { IncomeRecord, IncomeSource, PeriodKey } from '../lib/types'

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: '1m', label: '1 month' },
  { key: '3m', label: '3 months' },
  { key: '6m', label: '6 months' },
  { key: '1y', label: '1 year' },
  { key: 'all', label: 'All time' },
]

const labelFor = (p: PeriodKey) => PERIODS.find((x) => x.key === p)?.label ?? p

export function IncomePage({ onGoToVehicle }: { onGoToVehicle: () => void }) {
  const {
    activeVehicle,
    settings,
    loading,
    incomeFor,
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
    let fromIso: string
    if (period === 'all') {
      fromIso = '0001-01-01'
    } else {
      const from = new Date()
      from.setMonth(from.getMonth() - (period === '1m' ? 1 : period === '3m' ? 3 : period === '6m' ? 6 : 12))
      fromIso = from.toISOString().split('T')[0]
    }
    return records.filter((r) => r.date >= fromIso && r.date <= todayISO())
  }, [records, period])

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
        title="Income"
        subtitle={`Earnings for ${activeVehicle.name} · ${periodLabel(period)}`}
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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label={t('Total income')}
          value={formatCurrency(totalIncome, currency)}
          sub={`${recordsInPeriod.length} records in period`}
          icon={Wallet}
          tone="green"
        />
        <Kpi
          label={t('Uber')}
          value={formatCurrency(totalsBySource.get('uber') ?? 0, currency)}
          sub={`${(recordsBySource.get('uber') ?? []).length} rides`}
          icon={ArrowUpRight}
          tone="blue"
        />
        <Kpi
          label={t('InDrive')}
          value={formatCurrency(totalsBySource.get('indrive') ?? 0, currency)}
          sub={`${(recordsBySource.get('indrive') ?? []).length} rides`}
          icon={ArrowUpRight}
          tone="indigo"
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
          tone="amber"
        />
      </div>

      {loading ? (
        <Card className="mt-4">
          <div className="py-6 text-center text-sm text-zinc-500">{t('Loading income records…')}</div>
        </Card>
      ) : recordsInPeriod.length === 0 ? (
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
      ) : (
        <Card className="mt-4 overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-3">{t('Date')}</th>
                  <th className="px-4 py-3">{t('Source')}</th>
                  <th className="px-4 py-3">{t('Description')}</th>
                  <th className="px-4 py-3">{t('Amount')}</th>
                  <th className="px-4 py-3">{t('Notes')}</th>
                  <th className="px-4 py-3 text-right">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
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
                      className="hover:bg-zinc-50/50 dark:hover:bg-zinc-900/50 transition-colors"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">
                        {formatDate(r.date)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge tone="blue">{incomeLabel(r.source)}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-zinc-700 dark:text-zinc-300">
                        {r.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-green-600 dark:text-green-400">
                        {formatCurrency(r.amount, currency)}
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-500 dark:text-zinc-500 truncate max-w-[150px]">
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
                            <Edit2 className="size-3.5 text-zinc-500" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingId(r.id)}
                            title={t('Delete record')}
                          >
                            <Trash2 className="size-3.5 text-rose-500" />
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
                className="flex items-center justify-between gap-4 p-3 bg-zinc-50/50 dark:bg-zinc-900/50 rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <Badge tone="blue">{s.label}</Badge>
                  <span className="text-sm text-zinc-500 dark:text-zinc-400">
                    {srcRecords.length} {t('record')}{srcRecords.length !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="font-semibold tabular-nums text-green-600 dark:text-green-400">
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