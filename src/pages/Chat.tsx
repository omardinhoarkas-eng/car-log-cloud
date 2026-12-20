import { useRef, useState, type FormEvent } from 'react'
import { Loader2, Mic, Send, Sparkles, Square } from 'lucide-react'
import { EmptyState, PageHeader, useToast } from '../components/ui'
import { useI18n } from '../context/i18n'
import { useData } from '../context/data'
import { groqChat, groqKey, groqTranscribe, type ChatMessage } from '../lib/groq'
import {
  EXPENSE_CATEGORIES,
  FUEL_TYPES,
  INCOME_SOURCES,
  MAINTENANCE_CATEGORIES,
} from '../lib/catalog'
import { computeAggregates } from '../lib/calc'
import { addMonthsISO, todayISO } from '../lib/format'
import type {
  ExpenseRecord,
  FuelRecord,
  IncomeRecord,
  MaintenanceRecord,
  UserSettings,
  Vehicle,
} from '../lib/types'

// Last-12-month stats per vehicle, for the system prompt
const STATS_MONTHS_BACK = 12
const fmt = (n: number, d = 1) => n.toFixed(d)

const MAX_HISTORY = 12
const REC_MIME = 'audio/webm'

const SUGGESTIONS = [
  'Am I making money this month?',
  'What is my average cost per km?',
  'When is my car due for service?',
]

function vehicleStatsLine(v: Vehicle, settings: UserSettings | null, s: StatsAccessors): string {
  const currency = settings?.currency ?? 'USD'
  const from = addMonthsISO(todayISO(), -STATS_MONTHS_BACK)
  const a = computeAggregates(s.fuelFor(v.id), s.serviceHistoryFor(v.id), s.expensesFor(v.id), s.incomeFor(v.id), from, todayISO())
  return [
    `- ${v.name}: ${v.make} ${v.model} ${v.year || '(year n/a)'}, vehicle_id ${v.id}`,
    `  odometer ${v.current_odometer} km`,
    `  last 12 months: distance ${a.distanceKm ? fmt(a.distanceKm) : '—'} km, avg fuel ${a.avgFuelLpm ? fmt(a.avgFuelLpm) : '—'} L/100km, cost ${a.costPerKm ? fmt(a.costPerKm) : '—'} ${currency}/km, expenses ${fmt(a.totalExpenses)} ${currency}, income ${fmt(a.totalIncome)} ${currency}`,
  ].join('\n')
}

type StatsAccessors = Pick<ReturnType<typeof useData>, 'fuelFor' | 'serviceHistoryFor' | 'expensesFor' | 'incomeFor'>

type Command =
  | { cmd: 'add_fuel'; data: Omit<FuelRecord, 'id' | 'user_id' | 'created_at'> }
  | { cmd: 'add_service_record'; data: Omit<MaintenanceRecord, 'id' | 'user_id' | 'created_at'> }
  | { cmd: 'add_expense'; data: Omit<ExpenseRecord, 'id' | 'user_id' | 'created_at'> }
  | { cmd: 'add_income'; data: Omit<IncomeRecord, 'id' | 'user_id' | 'created_at'> }

const SUCCESS_LABEL: Record<Command['cmd'], string> = {
  add_fuel: 'Fuel record added',
  add_service_record: 'Service record added',
  add_expense: 'Expense added',
  add_income: 'Income record added',
}

// Give the model the vehicle list, live stats, and a strict one-JSON-command
// protocol so it can act on the user's data, not just talk about it.
function buildSystemMessage(vehicles: Vehicle[], active: Vehicle | null, settings: UserSettings | null, stats: StatsAccessors): ChatMessage {
  const list = vehicles.length
    ? vehicles.map((v) => vehicleStatsLine(v, settings, stats)).join('\n')
    : '- (none yet)'
  return {
    role: 'assistant',
    content: [
      "You are the in-car assistant of Car Log Cloud. Answer about cars, fuel economy, maintenance, and the user's logged data in plain, practical language. Match the user's language. Keep replies short (under 4 sentences).",
      `Vehicles and their stats:\n${list}`,
      active
        ? `Active vehicle: ${active.name} (vehicle_id: ${active.id}) — use it when the user does not name a vehicle.`
        : 'No active vehicle yet — ask the user to add one before recording data.',
      'When comparing fuel economy with similar or competitor cars, use your web search to find real-world consumption figures for the same make/model/era, and compare them with the user\'s logged average above. Cite the source briefly; if you cannot find a fair comparison, say so instead of guessing.',
      'When you lack specifics about the user\'s car, driving habits, or intent, ask one short clarifying question instead of guessing. Remember facts the user shares earlier in this conversation and use them without re-asking.',
      'When the user asks you to record data, say it in plain language, then end your reply with one ```json fenced block in exactly one of these shapes (only include fields the user gave; numbers as numbers, dates as YYYY-MM-DD):',
      '{"cmd":"add_fuel","data":{"vehicle_id":"...","date":"YYYY-MM-DD","odometer":0,"quantity_l":0,"price_per_litre":0,"total_amount":0,"full_tank":true,"fuel_type":"petrol|diesel|cng|electric|other","station":"","notes":""}}',
      `{"cmd":"add_service_record","data":{"vehicle_id":"...","date":"YYYY-MM-DD","odometer":0,"category":"${MAINTENANCE_CATEGORIES.map((c) => c.value).join('|')}","description":"","cost":0,"provider":"","notes":""}}`,
      `{"cmd":"add_expense","data":{"vehicle_id":"...","date":"YYYY-MM-DD","category":"${EXPENSE_CATEGORIES.map((c) => c.value).join('|')}","description":"","amount":0,"provider":"","notes":""}}`,
      `{"cmd":"add_income","data":{"vehicle_id":"...","date":"YYYY-MM-DD","source":"${INCOME_SOURCES.map((c) => c.value).join('|')}","description":"","amount":0,"notes":""}}`,
      'If the request is not a data entry, reply in plain text with no JSON block.',
    ].join('\n'),
  }
}

// ISO date slice length ("2026-12-14" — 10 chars, date part of toISOString)
const ISO_DATE_LEN = 10

// Find the last balanced-brace object in a reply that JSON-parses and carries a
// "cmd" key — the model's command (its ```json fence holds no braces). Counts
// brace depth; unbalanced stray braces simply fail JSON.parse and are skipped.
function extractCommand(text: string): Record<string, unknown> | null {
  // split('') gives code-unit indices so slice(start, i + 1) stays aligned even with emoji.
  const [found] = text.split('').reduce<[Record<string, unknown> | null, number, number]>(
    (acc, ch, i) => {
      let [f, depth, start] = acc
      if (ch === '{') {
        if (depth === 0) start = i
        depth++
      } else if (ch === '}' && depth > 0) {
        depth--
        if (depth === 0) {
          try {
            const o: unknown = JSON.parse(text.slice(start, i + 1))
            if (o && typeof o === 'object' && 'cmd' in o) f = o as Record<string, unknown>
          } catch {
            // not JSON — keep scanning
          }
        }
      }
      return [f, depth, start]
    },
    [null, 0, -1],
  )
  return found
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isFinite(n) ? n : 0
}
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

function parseCommand(
  raw: Record<string, unknown>,
  vehicles: Vehicle[],
  active: Vehicle | null,
): Command | null {
  const kind = raw.cmd
  if (kind !== 'add_fuel' && kind !== 'add_service_record' && kind !== 'add_expense' && kind !== 'add_income') return null
  const d = (raw.data ?? {}) as Record<string, unknown>
  const ids = new Set(vehicles.map((v) => v.id))
  const vehicleId = ids.has(str(d.vehicle_id)) ? str(d.vehicle_id) : active?.id ?? ''
  if (!vehicleId) return null
  // "2026-12-14" (matches); "tomorrow" (rejects, falls back to today).
  // Tester: https://regex101.com/?regex=%5E%5Cd%7B4%7D-%5Cd%7B2%7D-%5Cd%7B2%7D%24
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str(d.date))
    ? str(d.date)
    : new Date().toISOString().slice(0, ISO_DATE_LEN)
  if (kind === 'add_fuel') {
    return {
      cmd: 'add_fuel',
      data: {
        vehicle_id: vehicleId,
        date,
        odometer: num(d.odometer),
        quantity_l: num(d.quantity_l),
        price_per_litre: num(d.price_per_litre),
        total_amount: num(d.total_amount),
        full_tank: d.full_tank === true || d.full_tank === 'true',
        fuel_type: (FUEL_TYPES as readonly string[]).includes(String(d.fuel_type))
          ? String(d.fuel_type)
          : 'other',
        station: str(d.station),
        notes: str(d.notes),
      },
    }
  }
  if (kind === 'add_service_record') {
    const category = MAINTENANCE_CATEGORIES.some((c) => c.value === d.category)
      ? (d.category as MaintenanceRecord['category'])
      : 'custom'
    return {
      cmd: 'add_service_record',
      data: {
        vehicle_id: vehicleId,
        date,
        odometer: num(d.odometer),
        category,
        description: str(d.description),
        cost: num(d.cost),
        provider: str(d.provider),
        notes: str(d.notes),
      },
    }
  }
  if (kind === 'add_expense') {
    const category = EXPENSE_CATEGORIES.some((c) => c.value === d.category)
      ? (d.category as ExpenseRecord['category'])
      : 'other'
    return {
      cmd: 'add_expense',
      data: {
        vehicle_id: vehicleId,
        date,
        category,
        description: str(d.description),
        amount: num(d.amount),
        provider: str(d.provider),
        notes: str(d.notes),
      },
    }
  }
  const source = INCOME_SOURCES.some((c) => c.value === d.source)
    ? (d.source as IncomeRecord['source'])
    : 'other'
  return {
    cmd: 'add_income',
    data: {
      vehicle_id: vehicleId,
      date,
      source,
      description: str(d.description),
      amount: num(d.amount),
      gross_amount: null,
      commission: null,
      bonuses: null,
      tips: null,
      other_income: null,
      shift_id: null,
      notes: str(d.notes),
    },
  }
}

export function ChatPage() {
  const { t, lang } = useI18n()
  const { toast } = useToast()
  const { vehicles, activeVehicle, addFuel, addServiceRecord, addExpense, addIncome, fuelFor, serviceHistoryFor, expensesFor, incomeFor, settings } = useData()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)

  const key = groqKey()

  // Dispatch a parsed command through the same useData writes the pages use,
  // then report the outcome as a chat line.
  const dispatch = async (c: Command): Promise<void> => {
    const writers: Record<Command['cmd'], (d: Record<string, unknown>) => Promise<{ ok: boolean; error?: string }>> = {
      add_fuel: (d) => addFuel(d as Omit<FuelRecord, 'id' | 'user_id' | 'created_at'>),
      add_service_record: (d) => addServiceRecord(d as Omit<MaintenanceRecord, 'id' | 'user_id' | 'created_at'>),
      add_expense: (d) => addExpense(d as Omit<ExpenseRecord, 'id' | 'user_id' | 'created_at'>),
      add_income: (d) => addIncome(d as Omit<IncomeRecord, 'id' | 'user_id' | 'created_at'>),
    }
    const r = await writers[c.cmd](c.data as unknown as Record<string, unknown>)
    setMessages((m) => [
      ...m,
      {
        role: 'assistant',
        content: r.ok
          ? t(SUCCESS_LABEL[c.cmd])
          : `${t('Something went wrong saving the record.')} ${r.ok ? '' : r.error}`,
      },
    ])
    if (r.ok) toast(t(SUCCESS_LABEL[c.cmd]))
    else toast(t('Record not saved'), 'error')
  }

  const send = async (text: string) => {
    const q = text.trim()
    if (!q || busy || !key) return
    const next = [...messages, { role: 'user' as const, content: q }]
    setMessages(next)
    setInput('')
    setError(null)
    setBusy(true)
    try {
      const reply = await groqChat([buildSystemMessage(vehicles, activeVehicle, settings, { fuelFor, serviceHistoryFor, expensesFor, incomeFor }), ...next.slice(-MAX_HISTORY)])
      const parsed = extractCommand(reply)
      const command = parsed ? parseCommand(parsed, vehicles, activeVehicle) : null
      // Strip the ```json fence (matches the whole block; the reply "no block here" is kept as-is).
      // Tester: https://regex101.com/?regex=%60%60%60json%5C%5B%5CS%5D%2A%3F%60%60%60
      const visible = parsed ? reply.replace(/```json[\s\S]*?```/g, '').trim() || reply : reply
      setMessages((m) => [...m, { role: 'assistant', content: visible }])
      if (command) await dispatch(command)
    } catch (e) {
      setError(e instanceof Error && e.message.startsWith('GROQ_HTTP_4')
        ? t('Groq rejected the request — check your API key or quota.')
        : t('Could not reach Groq. Check your connection and try again.'))
      toast(t('Chat request failed'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void send(input)
  }

  const stopRecording = (chunks: Blob[]) => {
    setRecording(false)
    setBusy(true)
    const recorder = recorderRef.current
    if (!recorder) return
    recorder.onstop = () => {
      void (async () => {
        try {
          const text = await groqTranscribe(new Blob(chunks, { type: REC_MIME }))
          if (text.trim()) await send(text)
          else setError(t('No speech detected in the recording.'))
        } catch {
          setError(t('Could not reach Groq. Check your connection and try again.'))
          toast(t('Voice transcription failed'), 'error')
        } finally {
          setBusy(false)
        }
      })()
    }
    recorder.stop()
  }

  const toggleMic = async () => {
    if (recording) {
      if (recorderRef.current?.state === 'recording') stopRecording(chunksRef.current)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream, { mimeType: REC_MIME })
      recorderRef.current = recorder
      chunksRef.current = []
      recorder.ondataavailable = (e) => {
        chunksRef.current = [...chunksRef.current, e.data]
      }
      recorder.start()
      setRecording(true)
    } catch {
      setError(t('Microphone access was blocked. Allow it and try again.'))
    }
  }

  const chunksRef = useRef<Blob[]>([])

  return (
    <div className="flex min-h-[60vh] flex-col">
      <PageHeader
        title={activeVehicle ? activeVehicle.name : t('Chat')}
        subtitle={key ? t('Text or voice — powered by Groq.') : t('Groq API key missing. Add VITE_GROQ_API_KEY to .env.local and restart the dev server.')}
      />
      {!key ? (
        <EmptyState
          icon={Sparkles}
          title={t('Chat unavailable')}
          description={t('Add your Groq API key to .env.local as VITE_GROQ_API_KEY, then restart the app.')}
        />
      ) : (
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex min-h-40 flex-1 flex-col gap-3 overflow-y-auto rounded-xl border border-hair bg-surface p-4">
            {messages.length === 0 ? (
              <div className="m-auto flex w-full flex-col gap-3">
                <p className="max-w-xs text-center text-xs text-muted">
                  {t('Ask about your car here — text or voice.')}
                </p>
                <div className="flex flex-col gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      className="rounded-pill border border-hair bg-surface px-3 py-2 text-left text-xs text-muted transition hover:text-accent"
                    >
                      {t(s)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <div
                  key={i}
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className={
                    m.role === 'user'
                      ? 'self-end rounded-lg bg-accentSoft px-3 py-2 text-sm text-ink'
                      : 'self-start rounded-lg bg-surface2 px-3 py-2 text-sm text-ink'
                  }
                >
                  {m.content}
                </div>
              ))
            )}
            {busy ? (
              <div className="flex items-center gap-2 text-xs text-muted">
                <Loader2 className="size-3.5 animate-spin" /> {t('Thinking…')}
              </div>
            ) : null}
          </div>
          {error ? <p className="text-xs text-neg">{error}</p> : null}
          <form onSubmit={onSubmit} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleMic()}
              disabled={busy && !recording}
              title={recording ? t('Stop recording') : t('Record voice')}
              className={
                recording
                  ? 'flex size-10 shrink-0 items-center justify-center rounded-lg bg-neg text-ink'
                  : 'flex size-10 shrink-0 items-center justify-center rounded-lg border border-hair bg-surface text-muted transition hover:text-accent'
              }
            >
              {recording ? <Square className="size-4" /> : <Mic className="size-4" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={recording ? t('Listening…') : t('Type a message…')}
              className="field h-10 flex-1"
            />
            <button
              type="submit"
              disabled={busy || !input.trim() || recording}
              title={t('Send')}
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-ink transition disabled:opacity-40"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
