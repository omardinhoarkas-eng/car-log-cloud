import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  X,
  type LucideIcon,
} from 'lucide-react'
import { clsx } from 'clsx'
import { useI18n } from '../context/i18n'

// ---------------------------------------------------------------- Button
type Variant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'destructive'
type Size = 'sm' | 'md' | 'lg' | 'icon'

const variantCls: Record<Variant, string> = {
  primary: 'bg-ink text-bg hover:opacity-90 active:opacity-95 shadow-sm',
  secondary:
    'bg-surface2 text-ink hover:bg-hair',
  outline:
    'border border-hair text-ink hover:bg-surface2',
  ghost:
    'text-muted hover:bg-surface2/70',
  danger: 'bg-neg text-bg hover:opacity-90 shadow-sm',
  destructive:
    'border border-neg/40 bg-negSoft text-neg hover:bg-neg/20',
}
const sizeCls: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-12 px-5 text-sm gap-2',
  icon: 'h-9 w-9',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  loading?: boolean
}) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center rounded-full font-medium transition select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        variantCls[variant],
        sizeCls[size],
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : null}
      {children}
    </button>
  )
}

// ---------------------------------------------------------------- Card
export function Card({
  className,
  children,
  inset = false,
}: {
  className?: string
  children: ReactNode
  inset?: boolean
}) {
  return (
    <div
      className={clsx(
        'bg-surface border border-hair rounded-card p-4 sm:p-5',
        inset && 'bg-surface2',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function CardHeader({
  title,
  subtitle,
  right,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  right?: ReactNode
  className?: string
}) {
  return (
    <div
      className={clsx(
        'mb-3 flex flex-wrap items-start justify-between gap-2',
        className,
      )}
    >
      <div>
        <h2 className="text-sm font-semibold text-ink">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-0.5 text-xs text-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
      {right ? <div className="flex items-center gap-2">{right}</div> : null}
    </div>
  )
}

// ---------------------------------------------------------------- Inputs
const FIELD_BASE =
  'bg-surface2 border border-hair text-ink placeholder:text-faint rounded-md h-9 px-3 text-sm transition ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed dark:bg-surface dark:border-hair dark:text-ink'

export { FIELD_BASE }

export function Input({
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={clsx(FIELD_BASE, className)} />
}

export function Textarea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...rest}
      className={clsx(FIELD_BASE, 'min-h-20 resize-y py-2', className)}
    />
  )
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={clsx(FIELD_BASE, 'appearance-none pe-8', className)}>
      {children}
    </select>
  )
}

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string
  hint?: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={clsx('block', className)}>
      <span className="mb-1 block min-h-8 text-xs font-medium leading-4 text-muted">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs text-faint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="mt-1 flex items-center gap-1 text-xs text-neg">
          <AlertTriangle className="size-3.5" /> {error}
        </span>
      ) : null}
    </label>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 rounded-lg border border-hair bg-surface px-3 py-2.5 text-left transition hover:border-hair/50 dark:border-hair dark:bg-surface dark:hover:border-hair/50"
    >
      <span>
        <span className="block text-sm font-medium text-ink">
          {label}
        </span>
        {description ? (
          <span className="block text-xs text-muted">
            {description}
          </span>
        ) : null}
      </span>
      <span
        className={clsx(
          'relative h-5 w-9 shrink-0 rounded-full transition',
          checked ? 'bg-accent' : 'bg-hair',
        )}
      >
        <span
          className={clsx(
            'absolute top-0.5 size-4 rounded-full bg-surface shadow transition-all',
            checked ? 'start-[18px]' : 'start-0.5',
          )}
        />
      </span>
    </button>
  )
}

// ---------------------------------------------------------------- Switch
export function Switch({
  checked,
  onChange,
  disabled,
  className,
}: {
  checked: boolean
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
  disabled?: boolean
  className?: string
}) {
  return (
    <label
      className={clsx(
        'inline-flex shrink-0 cursor-pointer',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={clsx(
          'relative h-5 w-9 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40',
          checked ? 'bg-accent' : 'bg-hair dark:bg-hair',
        )}
      >
        <span
          className={clsx(
            'absolute top-0.5 size-4 rounded-full bg-surface shadow transition-all',
            checked ? 'start-[18px]' : 'start-0.5',
          )}
        />
      </span>
    </label>
  )
}

// ---------------------------------------------------------------- Tabs
export function Tabs({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: { key: string; label: string }[]
  value: string
  onChange: (k: string) => void
  className?: string
}) {
  return (
    <div
      className={clsx(
        'inline-flex rounded-lg border border-hair bg-surface2 p-0.5 dark:border-hair dark:bg-surface',
        className,
      )}
      role="tablist"
    >
      {tabs.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={clsx(
            'rounded-md px-3 py-1.5 text-xs font-medium transition sm:text-sm',
            value === t.key
              ? 'bg-surface text-ink shadow-sm dark:bg-surface2 dark:text-ink'
              : 'text-muted hover:text-ink dark:text-muted dark:hover:text-ink',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- Badge
export type Tone = 'neutral' | 'pos' | 'warn' | 'neg' | 'accent'

const toneCls: Record<Tone, string> = {
  neutral: 'bg-surface2 text-muted',
  pos: 'bg-posSoft text-pos',
  warn: 'bg-warnSoft text-warn',
  neg: 'bg-negSoft text-neg',
  accent: 'bg-accentSoft text-accent',
}

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
        toneCls[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

// ---------------------------------------------------------------- Section
export function Section({
  title,
  subtitle,
  children,
  className,
  actions,
}: {
  title?: ReactNode
  subtitle?: ReactNode
  children: ReactNode
  className?: string
  actions?: ReactNode
}) {
  return (
    <section className={clsx('space-y-4', className)}>
      {title || actions ? (
        <div className="flex items-center justify-between gap-4">
          <div>
            {title && (
              <h2 className="text-sm font-semibold text-ink">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-muted">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      ) : null}
      {children}
    </section>
  )
}

// ---------------------------------------------------------------- StatDelta
export function StatDelta({
  value,
  isPositive,
  isNeutral = false,
  className,
}: {
  value: string | number
  isPositive: boolean
  isNeutral?: boolean
  className?: string
}) {
  if (isNeutral) {
    return (
      <span className={clsx('text-xs text-muted tabular-nums', className)}>
        {value}
      </span>
    )
  }

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-0.5 text-xs font-medium tabular-nums',
        isPositive ? 'text-pos' : 'text-neg',
        className,
      )}
    >
      {isPositive ? '↑' : '↓'}
      {value}
    </span>
  )
}

// ---------------------------------------------------------------- Sparkline
const SPARKLINE_VIEWBOX = 100

export function Sparkline({
  data,
  tone = 'accent',
  className,
}: {
  data: number[]
  tone?: Tone
  className?: string
}) {
  if (!data.length) return null

  const max = Math.max(...data, 1)
  const min = Math.min(...data)
  const range = max - min || 1
  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * SPARKLINE_VIEWBOX
    const y = SPARKLINE_VIEWBOX - ((v - min) / range) * SPARKLINE_VIEWBOX
    return `${x},${y}`
  }).join(' ')

  const colorMap: Record<Tone, string> = {
    neutral: 'var(--muted)',
    pos: 'var(--pos)',
    warn: 'var(--warn)',
    neg: 'var(--neg)',
    accent: 'var(--accent)',
  }

  return (
    <svg
      viewBox={`0 0 ${SPARKLINE_VIEWBOX} ${SPARKLINE_VIEWBOX}`}
      preserveAspectRatio="none"
      className={clsx('h-8 w-16 overflow-visible', className)}
    >
      <polyline
        fill="none"
        stroke={colorMap[tone]}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
        className="animate-chart-draw"
      />
    </svg>
  )
}

// ---------------------------------------------------------------- Empty state
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-hair px-6 py-12 text-center dark:border-hair',
        className,
      )}
    >
      {Icon ? (
        <div className="flex size-11 items-center justify-center rounded-full bg-surface2 text-muted dark:bg-surface dark:text-muted">
          <Icon className="size-5" />
        </div>
      ) : null}
      <h3 className="text-sm font-semibold text-ink">
        {title}
      </h3>
      {description ? (
        <p className="max-w-sm text-xs text-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  )
}

// ---------------------------------------------------------------- Modal
export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        aria-label="Close dialog"
        className="absolute inset-0 bg-bg/80 backdrop-blur-md"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={clsx(
          'relative z-10 w-full min-w-0 rounded-t-2xl bg-surface p-5 shadow-2xl animate-toast-in sm:m-4 sm:rounded-2xl',
          wide
            ? 'sm:max-w-[min(42rem,calc(100vw-2rem))]'
            : 'sm:max-w-md',
          'max-h-[90vh] overflow-y-auto border border-hair',
        )}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-ink">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-muted hover:bg-surface2 hover:text-ink dark:hover:bg-surface dark:hover:text-ink"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Confirm
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger = true,
  loading = false,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  body: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useI18n()
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        <div className="text-sm text-muted">{body}</div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel ?? t('Cancel')}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel ?? t('Delete')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- Toasts
export type ToastKind = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  kind: ToastKind
  text: string
}

interface ToastCtx {
  toast: (text: string, kind?: ToastKind) => void
}

const ToastContext = createContext<ToastCtx | null>(null)

const MAX_TOASTS = 3
const TOAST_DURATION_MS = 3500

let toastSeq = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const timers = useRef<Map<number, number>>(new Map())

  const toast = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = toastSeq++
    setItems((xs) => [...xs.slice(-MAX_TOASTS), { id, kind, text }])
    const t = window.setTimeout(() => {
      setItems((xs) => xs.filter((x) => x.id !== id))
      timers.current.delete(id)
    }, TOAST_DURATION_MS)
    timers.current.set(id, t)
  }, [])

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => window.clearTimeout(t))
  }, [])

  const value = useMemo(() => ({ toast }), [toast])
  const icons: Record<ToastKind, LucideIcon> = {
    success: CheckCircle2,
    error: AlertTriangle,
    info: Info,
  }

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 left-1/2 z-[60] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4 sm:bottom-6 sm:left-auto sm:end-6 sm:translate-x-0"
      >
        {items.map((t) => {
          const Icon = icons[t.kind]
          return (
            <div
              key={t.id}
              className={clsx(
                'pointer-events-auto flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm shadow-lg animate-toast-in',
                t.kind === 'success' &&
                  'border-pos/30 bg-pos/10 text-pos dark:border-pos/30 dark:bg-pos/10 dark:text-pos',
                t.kind === 'error' &&
                  'border-neg/30 bg-neg/10 text-neg dark:border-neg/30 dark:bg-neg/10 dark:text-neg',
                t.kind === 'info' &&
                  'border-hair bg-surface text-ink dark:border-hair dark:bg-surface dark:text-ink',
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="min-w-0 break-words">{t.text}</span>
              <button
                onClick={() => setItems((xs) => xs.filter((x) => x.id !== t.id))}
                aria-label="Dismiss"
                className="ml-auto shrink-0 opacity-60 hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastCtx {
  const v = useContext(ToastContext)
  if (!v) throw new Error('useToast outside ToastProvider')
  return v
}

// ---------------------------------------------------------------- Chart colors
// Shared by Dashboard and Reports so series keep their tokens in one place
export const CHART_COLORS = {
  income: 'var(--pos)',
  fuel: 'var(--fuel)',
  maintenance: 'var(--maint)',
  other: 'var(--neg)',
}

// ---------------------------------------------------------------- KPI tile
export function Kpi({
  label,
  value,
  sub,
  icon: Icon,
  tone = 'neutral',
  className,
}: {
  label: string
  value: string
  sub?: string
  icon?: LucideIcon
  tone?: Tone
  className?: string
}) {
  return (
    <Card className={clsx('flex items-start gap-3', className)}>
      {Icon ? (
        <div
          className={clsx(
            'flex size-9 shrink-0 items-center justify-center rounded-lg',
            toneCls[tone],
          )}
        >
          <Icon className="size-4.5" />
        </div>
      ) : null}
      <div className="min-w-0">
        <div className="text-xs font-medium text-muted">
          {label}
        </div>
        <div
          className="mt-0.5 break-words text-xl font-display font-semibold tabular-nums text-ink"
          title={value}
        >
          {value}
        </div>
        {sub ? (
          <div className="mt-0.5 break-words text-xs text-muted" title={sub}>
            {sub}
          </div>
        ) : null}
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------- Page header
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-lg font-semibold text-ink">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-xs text-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

// ---------------------------------------------------------------- Export buttons
export function ExportButtons({
  hasRows,
  entity,
  onCsv,
  onXlsx,
}: {
  hasRows: boolean
  entity: string
  onCsv: () => void
  onXlsx: () => void
}) {
  if (!hasRows) return null
  const { t } = useI18n()
  return (
    <>
      <Button variant="outline" size="sm" onClick={onXlsx}>
        {t('Excel')}
      </Button>
      <Button variant="outline" size="sm" onClick={onCsv}>
        {t('CSV')}
      </Button>
    </>
  )
}

// ---------------------------------------------------------------- Loading
export function LoadingBlock({ label }: { label?: string }) {
  const { t } = useI18n()
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
      <Loader2 className="size-4 animate-spin" />
      {label ?? t('Loading…')}
    </div>
  )
}