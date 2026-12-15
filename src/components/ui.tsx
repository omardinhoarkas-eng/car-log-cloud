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
  primary:
    'bg-indigo-600 text-white hover:bg-indigo-500 active:bg-indigo-700 shadow-sm',
  secondary:
    'bg-zinc-200 text-zinc-900 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700',
  outline:
    'border border-zinc-300 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800',
  ghost:
    'text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800',
  danger: 'bg-rose-600 text-white hover:bg-rose-500 shadow-sm',
  destructive:
    'border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20',
}
const sizeCls: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-xs gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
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
        'inline-flex items-center justify-center rounded-md font-medium transition select-none',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40',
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
}: {
  className?: string
  children: ReactNode
}) {
  return <div className={clsx('card p-4 sm:p-5', className)}>{children}</div>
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
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {subtitle}
          </p>
        ) : null}
      </div>
      {right ? <div className="flex items-center gap-2">{right}</div> : null}
    </div>
  )
}

// ---------------------------------------------------------------- Inputs
export function Input({
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={clsx('field', className)} />
}

export function Textarea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...rest}
      className={clsx('field min-h-20 resize-y', className)}
    />
  )
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={clsx('field appearance-none pe-8', className)}>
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
      <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-xs text-zinc-400 dark:text-zinc-500">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="mt-1 flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400">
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
      className="flex w-full items-center justify-between gap-4 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-left transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
    >
      <span>
        <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
          {label}
        </span>
        {description ? (
          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
            {description}
          </span>
        ) : null}
      </span>
      <span
        className={clsx(
          'relative h-5 w-9 shrink-0 rounded-full transition',
          checked ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-700',
        )}
      >
        <span
          className={clsx(
            'absolute top-0.5 size-4 rounded-full bg-white shadow transition-all',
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
          'relative h-5 w-9 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500/40',
          checked ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-700',
        )}
      >
        <span
          className={clsx(
            'absolute top-0.5 size-4 rounded-full bg-white shadow transition-all',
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
        'inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900',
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
              ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200',
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- Badge
type Tone = 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'indigo'

const toneCls: Record<Tone, string> = {
  neutral:
    'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  green:
    'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  amber:
    'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  red: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  blue: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  indigo:
    'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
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
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        toneCls[tone],
        className,
      )}
    >
      {children}
    </span>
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
        'flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 px-6 py-12 text-center dark:border-zinc-700',
        className,
      )}
    >
      {Icon ? (
        <div className="flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
          <Icon className="size-5" />
        </div>
      ) : null}
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
        {title}
      </h3>
      {description ? (
        <p className="max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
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
        className="absolute inset-0 bg-zinc-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={clsx(
          'relative z-10 w-full rounded-t-2xl bg-white p-5 shadow-xl animate-toast-in sm:m-4 sm:rounded-2xl dark:bg-zinc-900',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-md',
          'max-h-[90vh] overflow-y-auto',
        )}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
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
        <div className="text-sm text-zinc-600 dark:text-zinc-300">{body}</div>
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

let toastSeq = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const timers = useRef<Map<number, number>>(new Map())

  const toast = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = toastSeq++
    setItems((xs) => [...xs.slice(-3), { id, kind, text }])
    const t = window.setTimeout(() => {
      setItems((xs) => xs.filter((x) => x.id !== id))
      timers.current.delete(id)
    }, 3500)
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
                  'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200',
                t.kind === 'error' &&
                  'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200',
                t.kind === 'info' &&
                  'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200',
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
        <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {label}
        </div>
        <div className="mt-0.5 truncate text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
          {value}
        </div>
        {sub ? (
          <div className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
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
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          {title}
        </h1>
        {subtitle ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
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
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-500 dark:text-zinc-400">
      <Loader2 className="size-4 animate-spin" />
      {label ?? t('Loading…')}
    </div>
  )
}
