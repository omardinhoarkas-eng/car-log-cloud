import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, Car, CreditCard, Plus, Trash2, Edit2, Wallet } from 'lucide-react'

// TypeScript patterns enforcer - magic numbers extraction
const MAX_PERCENT = 100
const WARN_THRESHOLD = 80
const BUDGET_NOT_SET = 0

// Category to badge tone mapping for new Tone type
const categoryToneMap: Record<ExpenseCategory, 'warn' | 'neg' | 'pos' | 'accent' | 'neutral'> = {
  parking: 'accent',
  tolls: 'neutral',
  cleaning: 'pos',
  insurance: 'neutral',
  registration: 'neutral',
  repairs: 'neg',
  tires: 'warn',
  other: 'neutral',
}

// Progress bar color lookup - avoids nested ternary
const getProgressBarColor = (overBudget: boolean, pct: number): string => {
  if (overBudget) return 'bg-neg'
  if (pct >= WARN_THRESHOLD) return 'bg-warn'
  return 'bg-pos'
}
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
  Textarea,
  Tabs,
} from '../components/ui'
import { EXPENSE_CATEGORIES, expenseLabel } from '../lib/catalog'
import { inRange } from '../lib/calc'
import { usePeriod } from '../lib/period'
import type { PeriodPreset } from '../lib/types'
import { PeriodPicker } from '../components/PeriodPicker'
import { downloadCsv, downloadXlsx } from '../lib/exporters'
import { displayDistance, formatDate, formatCurrency, formatNumber, todayISO, unitLabel } from '../lib/format'
import type { ExpenseCategory, ExpenseRecord } from '../lib/types'

type SubTab = 'records' | 'budgets'

export function ExpensesPage({ onGoToVehicle }: { onGoToVehicle: () => void }) {
  const {
    activeVehicle,
    settings,
    loading,
    expensesFor,
    budgets,
    addExpense,
    updateExpense,
    deleteExpense,
    setBudget,
  } = useData()
  const { toast } = useToast()
  const { t } = useI18n()
  const [range, setPeriod] = usePeriod()

  const currency = settings?.currency ?? 'EGP'
  const unit = settings?.distance_unit ?? 'km'

  const [tab, setTab] = useState<SubTab>('records')

  // Modals state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<ExpenseRecord | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Form state
  const [date, setDate] = useState(todayISO())
  const [category, setCategory] = useState<ExpenseCategory>('repairs')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [provider, setProvider] = useState('')
  const [notes, setNotes] = useState('')

  const vehicleId = activeVehicle?.id ?? ''
  const records = useMemo(() => expensesFor(vehicleId), [expensesFor, vehicleId])

  const periodRecords = useMemo(
    () => records.filter((r) => inRange(r.date, range.from, range.to)),
    [records, range.from, range.to]
  )

  const recordsDesc = useMemo(() => {
    return periodRecords.slice().sort((a, b) => {
      const dateA = a.date ?? ''
      const dateB = b.date ?? ''
      return dateB.localeCompare(dateA)
    })
  }, [periodRecords])

  // Budget state - derive map from context `budgets` array
  const budgetsMap = useMemo(() => {
    const map = Object.fromEntries(
      EXPENSE_CATEGORIES.map((c) => [c.value, 0])
    ) as Record<ExpenseCategory, number>
    if (budgets) {
      budgets.forEach((b) => {
        map[b.category] = Number(b.amount)
      })
    }
    return map
  }, [budgets])

  const [localBudgets, setLocalBudgets] = useState<Record<ExpenseCategory, number>>(
    Object.fromEntries(
      EXPENSE_CATEGORIES.map((c) => [c.value, 0])
    ) as Record<ExpenseCategory, number>
  )

  useEffect(() => {
    setLocalBudgets(budgetsMap)
  }, [budgetsMap])

  // In-progress text per category — committed to Supabase only on blur/Enter,
  // not on every keystroke (per-keystroke upserts wrote 0, 5, 50, 500 for "500").
  const [budgetDrafts, setBudgetDrafts] = useState<Partial<Record<ExpenseCategory, string>>>({})

  const setBudgetCount = useMemo(
    () => budgets?.filter((b) => Number(b.amount) > 0).length ?? 0,
    [budgets]
  )

  const totals = useMemo(() => {
    const byCat: Record<ExpenseCategory, number> = Object.fromEntries(
      EXPENSE_CATEGORIES.map((c) => [c.value, 0])
    ) as Record<ExpenseCategory, number>
    let total = 0
    periodRecords.forEach((r) => {
      byCat[r.category] = (byCat[r.category] ?? 0) + Number(r.amount)
      total += Number(r.amount)
    })
    return { total, byCat }
  }, [periodRecords])

  const openAdd = () => {
    setEditingRecord(null)
    setDate(todayISO())
    setCategory('repairs')
    setAmount('')
    setDescription('')
    setProvider('')
    setNotes('')
    setModalOpen(true)
  }

  const openEdit = (r: ExpenseRecord) => {
    setEditingRecord(r)
    setDate(r.date)
    setCategory(r.category)
    setAmount(String(r.amount))
    setDescription(r.description || '')
    setProvider(r.provider || '')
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
      category,
      amount: parseFloat(amount) || 0,
      description: description.trim() || '',
      provider: provider.trim() || '',
      notes: notes.trim() || '',
    }

    let res
    if (editingRecord) {
      res = await updateExpense(editingRecord.id, payload)
    } else {
      res = await addExpense(payload)
    }

    setBusy(false)
    if (res.ok) {
      toast(editingRecord ? t('Expense updated') : t('Expense added'))
      setModalOpen(false)
    } else {
      toast(res.error, 'error')
    }
  }

  const handleDelete = async () => {
    if (!deletingId) return
    setBusy(true)
    const res = await deleteExpense(deletingId)
    setBusy(false)
    if (res.ok) {
      toast(t('Expense deleted'))
      setDeletingId(null)
    } else {
      toast(res.error, 'error')
    }
  }

  const commitBudget = async (cat: ExpenseCategory, text: string) => {
    const amount = parseFloat(text) || 0
    setBudgetDrafts((d) => ({ ...d, [cat]: '' }))
    const res = await setBudget(cat, amount)
    if (res.ok) {
      toast(`${t('Budget')} for ${expenseLabel(cat)} ${t('updated')}`, 'success')
    } else {
      toast(res.error, 'error')
    }
  }

  const exportSpec = useMemo(() => {
    return {
      entity: t('Expense Records'),
      headers: [
        t('Date'),
        t('Category'),
        `Amount (${currency})`,
        t('Description'),
        t('Provider'),
        t('Notes'),
      ],
      rows: recordsDesc.map((r) => [
        r.date,
        expenseLabel(r.category),
        r.amount,
        r.description || '',
        r.provider || '',
        r.notes || '',
      ]),
    }
  }, [recordsDesc, currency])

  const budgetExportSpec = useMemo(() => {
    return {
      entity: t('Expense Budgets'),
      headers: [t('Category'), `Budget (${currency})`, `Spent (${currency})`, `Remaining (${currency})`, `Usage %`],
      rows: EXPENSE_CATEGORIES.map((c) => {
        const budget = localBudgets[c.value] ?? 0
        const spent = totals.byCat[c.value] ?? 0
        const remaining = budget - spent
        const pct = budget > 0 ? ((spent / budget) * MAX_PERCENT).toFixed(1) : '0'
        return [expenseLabel(c.value), budget, spent, remaining, pct + '%']
      }),
    }
  }, [localBudgets, totals.byCat, currency])

  if (!activeVehicle) {
    return (
      <>
        <PageHeader title={t('Expenses')} subtitle={t('Track spending and set per-category budgets')} />
        <EmptyState
          icon={Car}
          title={t('No vehicle selected')}
          description={t('Add or select a vehicle to manage expenses and budgets.')}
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
        title={t('Expenses')}
        subtitle={`Spending and budgets for ${activeVehicle.name}`}
        actions={
          <>
            <PeriodPicker />
            {tab === 'budgets' ? (
              <ExportButtons
                hasRows={EXPENSE_CATEGORIES.length > 0}
                entity={t('Expense Budgets')}
                onCsv={() => downloadCsv(budgetExportSpec)}
                onXlsx={() => downloadXlsx(budgetExportSpec)}
              />
            ) : (
              <ExportButtons
                hasRows={periodRecords.length > 0}
                entity={t('Expense Records')}
                onCsv={() => downloadCsv(exportSpec)}
                onXlsx={() => downloadXlsx(exportSpec)}
              />
            )}
            {tab === 'records' && (
              <Button onClick={openAdd}>
                <Plus className="size-4" /> {t('Add Expense')}
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label={t('Total expenses')}
          value={formatCurrency(totals.total, currency)}
          sub={`${periodRecords.length} records`}
          icon={Wallet}
          tone="neg"
        />
        <Kpi
          label={t('Total budgeted')}
          value={
            formatCurrency(
              EXPENSE_CATEGORIES.reduce((s, c) => s + (localBudgets[c.value] ?? 0), 0),
              currency
            )
          }
          sub={t('Sum of all category budgets')}
          icon={Wallet}
          tone="neutral"
        />
        <Kpi
          label={t('Budget utilization')}
          value={
            EXPENSE_CATEGORIES.some((c) => (localBudgets[c.value] ?? 0) > 0)
              ? formatNumber(
                  (EXPENSE_CATEGORIES.reduce((s, c) => s + (totals.byCat[c.value] ?? 0), 0) /
                    EXPENSE_CATEGORIES.reduce((s, c) => s + (localBudgets[c.value] ?? 0), 0)) *
                    MAX_PERCENT
                ) + '%'
              : '—'
          }
          sub={t('Spent / Budgeted')}
          icon={Wallet}
          tone="warn"
        />
        <Kpi
          label={t('Top category')}
          value={
            totals.total > 0
              ? expenseLabel(
                  EXPENSE_CATEGORIES.reduce((a, b) =>
                    (totals.byCat[a.value] ?? 0) > (totals.byCat[b.value] ?? 0) ? a : b
                  ).value
                )
              : '—'
          }
          sub={
            totals.total > 0
              ? formatCurrency(
                  Math.max(...EXPENSE_CATEGORIES.map((c) => totals.byCat[c.value] ?? 0)),
                  currency
                )
              : t('No expenses yet')
          }
          icon={Wallet}
          tone="accent"
        />
      </div>

      <div className="mt-4 flex items-center justify-between border-b border-hair pb-3">
        <Tabs
          tabs={[
            { key: 'records', label: `${t('Records')} (${periodRecords.length})` },
            { key: 'budgets', label: `${t('Budgets')} (${setBudgetCount})` },
          ]}
          value={tab}
          onChange={(k) => setTab(k as SubTab)}
        />
      </div>

      {(() => {
        if (loading) {
          return (
            <Card className="mt-4">
              <div className="py-6 text-center text-sm text-faint">{t('Loading expenses…')}</div>
            </Card>
          )
        }
        if (tab === 'records' && periodRecords.length === 0) {
          return (
            <EmptyState
              className="mt-4"
              icon={CreditCard}
              title={t('No expenses logged yet')}
              description={t('Track repairs, insurance, parking, washing and other costs.')}
              action={
                <Button onClick={openAdd}>
                  <Plus className="size-4" /> {t('Log first expense')}
                </Button>
              }
            />
          )
        }
        if (tab === 'records') {
          return (
            <Card className="mt-4 overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-hair bg-surface2 text-xs font-semibold uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-4 py-3">{t('Date')}</th>
                      <th className="px-4 py-3">{t('Category')}</th>
                      <th className="px-4 py-3">{t('Amount')}</th>
                      <th className="px-4 py-3">{t('Description')}</th>
                      <th className="px-4 py-3">{t('Provider')}</th>
                      <th className="px-4 py-3 text-right">{t('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hair">
                    {recordsDesc.map((r) => (
                      <tr
                        key={r.id}
                        className="hover:bg-surface2/50 transition-colors"
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-ink">
                          {formatDate(r.date)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge tone={categoryToneMap[r.category] ?? 'neutral'}>{expenseLabel(r.category)}</Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-ink">
                          {formatCurrency(r.amount, currency)}
                        </td>
                        <td className="px-4 py-3 text-xs text-muted max-w-xs truncate">
                          {r.description || '—'}
                          {r.notes ? (
                            <div className="text-[11px] text-faint italic truncate">{r.notes}</div>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                          {r.provider || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEdit(r)}
                              title={t('Edit record')}
                              aria-label={t('Edit record')}
                            >
                              <Edit2 className="size-3.5 text-faint" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeletingId(r.id)}
                              title={t('Delete record')}
                              aria-label={t('Delete record')}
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
        }
        return (
        <div className="mt-4 space-y-3">
          {EXPENSE_CATEGORIES.map((c) => {
            const budget = localBudgets[c.value] ?? BUDGET_NOT_SET
            const spent = totals.byCat[c.value] ?? BUDGET_NOT_SET
            const remaining = budget - spent
            const pct = budget > BUDGET_NOT_SET ? (spent / budget) * MAX_PERCENT : BUDGET_NOT_SET
            const overBudget = spent > budget && budget > BUDGET_NOT_SET

            const progressBarColor = getProgressBarColor(overBudget, pct)

            return (
              <Card key={c.value} className={overBudget ? 'border-neg' : ''}>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-4">
                    <div className="flex items-center gap-2">
                      <div className="flex size-8 items-center justify-center rounded-lg bg-warnSoft text-warn">
                        <Wallet className="size-4" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-sm text-ink">
                          {expenseLabel(c.value)}
                        </h3>
                        <div className="text-xs text-muted">
                          {t('Budget')}:{' '}
                          {budget > BUDGET_NOT_SET ? formatCurrency(budget, currency) : <span className="italic">{t('Not set')}</span>}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-4">
                    <div className="w-full h-2 bg-hair rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${progressBarColor}`}
                        style={{ width: `${Math.min(pct, MAX_PERCENT)}%` }}
                      />
                    </div>
                    <div className="mt-1 flex justify-between text-xs">
                      <span className="text-muted">
                        {t('Spent')}: {formatCurrency(spent, currency)}
                      </span>
                      <span className={overBudget ? 'text-neg font-semibold' : 'text-muted'}>
                        {pct.toFixed(0)}% {t('used')}
                      </span>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <div className="text-right text-sm">
                      <div className="font-semibold tabular-nums text-ink">
                        {formatCurrency(remaining, currency)}
                      </div>
                      <div className="text-xs text-muted">
                        {overBudget ? <span className="text-neg">{t('Over budget')}</span> : t('Remaining')}
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <Field label={t('Budget')}>
                      <Input
                        type="number"
                        min={0}
                        step="any"
                        value={
                          budgetDrafts[c.value] ??
                          (budget > BUDGET_NOT_SET ? String(budget) : '')
                        }
                        onChange={(e) =>
                          setBudgetDrafts((d) => ({ ...d, [c.value]: e.target.value }))
                        }
                        onBlur={() => {
                          const text = budgetDrafts[c.value]
                          if (text !== undefined && text !== '') commitBudget(c.value, text)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && budgetDrafts[c.value] !== '')
                            commitBudget(c.value, budgetDrafts[c.value] as string)
                        }}
                        placeholder="0"
                        className="w-full"
                      />
                    </Field>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    )}

      {/* Modal Add/Edit */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRecord ? t('Edit Expense') : t('Add Expense')}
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
            <Field label={t('Category')}>
              <Select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {t(c.label)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label={`Amount (${currency})`}>
            <Input
              type="number"
              required
              min={0}
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1500"
            />
          </Field>

          <Field label={t('Description')}>
            <Input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('e.g. Brake pads replacement')}
            />
          </Field>

          <Field label={t('Provider / Shop (Optional)')}>
            <Input
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              placeholder={t('e.g. Bosch Service Center')}
            />
          </Field>

          <Field label={t('Notes (Optional)')}>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('Part numbers, warranty info...')}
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
              {editingRecord ? t('Save Changes') : t('Add Expense')}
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
        title={t('Delete Expense')}
        body={t('Are you sure you want to delete this expense record? This action cannot be undone.')}
      />
    </>
  )
}