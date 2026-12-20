import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from './auth'
import { queries } from '../lib/query'
import { supabase } from '../lib/supabase'
import type {
  DriverShift,
  ExpenseBudget,
  ExpenseRecord,
  FuelRecord,
  IncomeRecord,
  MaintenanceRecord,
  MaintenanceSchedule,
  OdometerReading,
  UserSettings,
  Vehicle,
} from '../lib/types'

type Result = { ok: true } | { ok: false; error: string }

function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message
  if (typeof e === 'string') return e
  try {
    return JSON.stringify(e)
  } catch {
    return String(e)
  }
}

interface DataCtx {
  loading: boolean
  reload: () => Promise<void>

  vehicles: Vehicle[]
  activeVehicle: Vehicle | null
  activeVehicleId: string | null
  setActiveVehicleId: (id: string | null) => void

  settings: UserSettings | null
  saveSettings: (patch: Partial<UserSettings>) => Promise<Result>

  // All of the user's rows (scoped by RLS); per-active-vehicle slices are
  // derived with useMemo so pages read one shared source of truth.
  fuel: FuelRecord[]
  fuelFor: (vehicleId: string) => FuelRecord[]
  outOfOrderFuel: (vehicleId: string) => Set<string>

  schedules: MaintenanceSchedule[]
  schedulesFor: (vehicleId: string) => MaintenanceSchedule[]

  serviceHistory: MaintenanceRecord[]
  serviceHistoryFor: (vehicleId: string) => MaintenanceRecord[]

  expenses: ExpenseRecord[]
  expensesFor: (vehicleId: string) => ExpenseRecord[]

  budgets: ExpenseBudget[]
  setBudget: (category: string, amount: number) => Promise<Result>

  income: IncomeRecord[]
  incomeFor: (vehicleId: string) => IncomeRecord[]

  odometerReadings: OdometerReading[]
  driverShifts: DriverShift[]

  addOdometerReading: (r: Omit<OdometerReading, 'id' | 'user_id' | 'created_at'>) => Promise<Result>
  deleteOdometerReading: (id: string) => Promise<Result>
  addDriverShift: (r: Omit<DriverShift, 'id' | 'user_id' | 'created_at'>) => Promise<Result>
  updateDriverShift: (id: string, patch: Partial<DriverShift>) => Promise<Result>
  deleteDriverShift: (id: string) => Promise<Result>

  addVehicle: (v: Omit<Vehicle, 'id' | 'user_id' | 'created_at'>) => Promise<Result & { id?: string }>
  updateVehicle: (id: string, patch: Partial<Vehicle>) => Promise<Result>
  deleteVehicle: (id: string) => Promise<Result>

  addFuel: (r: Omit<FuelRecord, 'id' | 'user_id' | 'created_at'>) => Promise<Result>
  updateFuel: (id: string, patch: Partial<FuelRecord>) => Promise<Result>
  deleteFuel: (id: string) => Promise<Result>

  addSchedule: (r: Omit<MaintenanceSchedule, 'id' | 'user_id' | 'created_at'>) => Promise<Result>
  updateSchedule: (id: string, patch: Partial<MaintenanceSchedule>) => Promise<Result>
  deleteSchedule: (id: string) => Promise<Result>

  addServiceRecord: (r: Omit<MaintenanceRecord, 'id' | 'user_id' | 'created_at'>) => Promise<Result>
  updateServiceRecord: (id: string, patch: Partial<MaintenanceRecord>) => Promise<Result>
  deleteServiceRecord: (id: string) => Promise<Result>

  addExpense: (r: Omit<ExpenseRecord, 'id' | 'user_id' | 'created_at'>) => Promise<Result>
  updateExpense: (id: string, patch: Partial<ExpenseRecord>) => Promise<Result>
  deleteExpense: (id: string) => Promise<Result>

  addIncome: (r: Omit<IncomeRecord, 'id' | 'user_id' | 'created_at'>) => Promise<Result>
  updateIncome: (id: string, patch: Partial<IncomeRecord>) => Promise<Result>
  deleteIncome: (id: string) => Promise<Result>
}

const Ctx = createContext<DataCtx | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [loading, setLoading] = useState(false)
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [settings, setSettings] = useState<UserSettings | null>(null)
  const [fuel, setFuel] = useState<FuelRecord[]>([])
  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([])
  const [serviceHistory, setServiceHistory] = useState<MaintenanceRecord[]>([])
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([])
  const [budgets, setBudgets] = useState<ExpenseBudget[]>([])
  const [income, setIncome] = useState<IncomeRecord[]>([])
  const [odometerReadings, setOdometerReadings] = useState<OdometerReading[]>([])
  const [driverShifts, setDriverShifts] = useState<DriverShift[]>([])

  const [activeVehicleId, setActiveVehicleId] = useState<string | null>(null)

  const activeKey = userId ? `carlog.activeVehicle.${userId}` : null

  // `background` reloads (realtime events, post-write refresh) must not flip
  // `loading` — a full-screen "Loading…" flicker on every realtime ping is what
  // made tab bodies look empty under populated labels.
  const reload = useCallback(async (background = false) => {
    if (!userId) return
    if (!background) setLoading(true)
    try {
      const [v, s, f, sc, mh, ex, b, inc, od, sh] = await Promise.all([
        queries.vehicles(),
        queries.settings(),
        queries.fuel(),
        queries.maintenanceSchedules(),
        queries.maintenanceRecords(),
        queries.expenses(),
        queries.budgets(),
        queries.income(),
        queries.odometerReadings(),
        queries.driverShifts(),
      ])
      setVehicles(v)
      setSettings(s)
      setFuel(f)
      setSchedules(sc)
      setServiceHistory(mh)
      setExpenses(ex)
      setBudgets(b)
      setIncome(inc)
      setOdometerReadings(od)
      setDriverShifts(sh)

      // Restore or pick the active vehicle.
      let remembered: string | null = null
      if (activeKey) {
        try {
          remembered = localStorage.getItem(activeKey)
        } catch {
          /* ignore */
        }
      }
      const next =
        remembered && v.some((x) => x.id === remembered)
          ? remembered
          : (v[0]?.id ?? null)
      setActiveVehicleId(next)
      if (next && activeKey) {
        try {
          localStorage.setItem(activeKey, next)
        } catch {
          /* ignore */
        }
      }
    } catch (e) {
      // Keep last-known data; the next realtime event retries.
      console.warn('[car-log] reload failed', e)
    } finally {
      if (!background) setLoading(false)
    }
  }, [userId, activeKey])

  useEffect(() => {
    if (!userId) {
      setVehicles([])
      setFuel([])
      setSchedules([])
      setServiceHistory([])
      setExpenses([])
      setBudgets([])
      setIncome([])
      setOdometerReadings([])
      setDriverShifts([])
      setSettings(null)
      setActiveVehicleId(null)
      return
    }
    void reload()
  }, [userId, reload])

  // Cross-device realtime: any change to the user's data in another tab/device
  // triggers a full refetch. (Supabase RLS scopes postgres_changes per user.)
  // Trailing debounce coalesces bursts: one write lands as several
  // postgres_changes events, and each would otherwise fire a full 10-table reload.
  const DEBOUNCE_MS = 400
  useEffect(() => {
    if (!userId) return
    const sb = supabase
    if (!sb) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const ch = sb.channel(`carlog-realtime-${userId}`)
    ch.on('postgres_changes', { event: '*', schema: 'public' }, () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        timer = null
        void reload(true)
      }, DEBOUNCE_MS)
    })
    ch.subscribe()
    return () => {
      if (timer) clearTimeout(timer)
      void sb.removeChannel(ch)
    }
  }, [userId, reload])

  const setActiveVehicleIdPersisted = useCallback(
    (id: string | null) => {
      setActiveVehicleId(id)
      if (id && activeKey) {
        try {
          localStorage.setItem(activeKey, id)
        } catch {
          /* ignore */
        }
      }
    },
    [activeKey],
  )

  const activeVehicle = useMemo(
    () => vehicles.find((v) => v.id === activeVehicleId) ?? null,
    [vehicles, activeVehicleId],
  )

  const byVehicle = useCallback(
    <T extends { vehicle_id: string }>(rows: T[]) => (vehicleId: string): T[] =>
      rows.filter((r) => r.vehicle_id === vehicleId),
    [],
  )

  const fuelFor = useCallback(byVehicle(fuel), [fuel, byVehicle])
  const schedulesFor = useCallback(byVehicle(schedules), [schedules, byVehicle])
  const serviceHistoryFor = useCallback(
    byVehicle(serviceHistory),
    [serviceHistory, byVehicle],
  )
  const expensesFor = useCallback(byVehicle(expenses), [expenses, byVehicle])
  const incomeFor = useCallback(byVehicle(income), [income, byVehicle])

  /** §8: flag out-of-order odometer reads instead of rejecting silently. */
  const outOfOrderFuel = useCallback(
    (vehicleId: string): Set<string> => {
      const rows = fuelFor(vehicleId).slice().sort((a, b) => {
        const dateA = a.date ?? ''
        const dateB = b.date ?? ''
        if (dateA === dateB) {
          const ca = a.created_at ?? ''
          const cb = b.created_at ?? ''
          return ca.localeCompare(cb)
        }
        return dateA.localeCompare(dateB)
      })
      // A row is "out of order" when it's below the running-max odometer of all
      // earlier rows. cumMax[i] = max of odometers up to and including row i.
      const cumMax = rows.reduce<number[]>((acc, r) => {
        acc.push(Math.max(acc[acc.length - 1] ?? -Infinity, r.odometer))
        return acc
      }, [])
      const bad = new Set(
        rows
          .map((r, i) => ({ r, prev: i === 0 ? -Infinity : (cumMax[i - 1] ?? -Infinity) }))
          .filter(({ r, prev }) => r.odometer < prev)
          .map(({ r }) => r.id)
      )
      return bad
    },
    [fuelFor],
  )

  // ---------- generic write helper with local state sync ----------
  const patchFuel = useCallback((id: string, patch: Partial<FuelRecord>, remove = false) => {
    setFuel((rows) =>
      remove
        ? rows.filter((r) => r.id !== id)
        : rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    )
  }, [])

  const patchSchedule = useCallback(
    (id: string, patch: Partial<MaintenanceSchedule>, remove = false) => {
      setSchedules((rows) =>
        remove
          ? rows.filter((r) => r.id !== id)
          : rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      )
    },
    [],
  )

  const patchServiceRecord = useCallback(
    (id: string, patch: Partial<MaintenanceRecord>, remove = false) => {
      setServiceHistory((rows) =>
        remove
          ? rows.filter((r) => r.id !== id)
          : rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      )
    },
    [],
  )

  const patchExpense = useCallback(
    (id: string, patch: Partial<ExpenseRecord>, remove = false) => {
      setExpenses((rows) =>
        remove
          ? rows.filter((r) => r.id !== id)
          : rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      )
    },
    [],
  )

  const patchIncome = useCallback(
    (id: string, patch: Partial<IncomeRecord>, remove = false) => {
      setIncome((rows) =>
        remove
          ? rows.filter((r) => r.id !== id)
          : rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      )
    },
    [],
  )

  const addVehicle = useCallback(
    async (
      v: Omit<Vehicle, 'id' | 'user_id' | 'created_at'>,
    ): Promise<Result & { id?: string }> => {
      try {
        const row = await queries.insert('vehicles', v) as Vehicle | undefined
        if (!row) return { ok: true }
        setVehicles((rows) => [...rows, row])
        if (!activeVehicleId) setActiveVehicleId(row.id)
        return { ok: true, id: row.id }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [activeVehicleId],
  )

  const updateVehicle = useCallback(
    async (id: string, patch: Partial<Vehicle>): Promise<Result> => {
      try {
        await queries.update('vehicles', id, patch)
        setVehicles((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const deleteVehicle = useCallback(
    async (id: string): Promise<Result> => {
      try {
        // RLS + FK ON DELETE CASCADE remove all child rows server-side.
        await queries.delete('vehicles', id)
        setFuel((rows) => rows.filter((r) => r.vehicle_id !== id))
        setSchedules((rows) => rows.filter((r) => r.vehicle_id !== id))
        setServiceHistory((rows) => rows.filter((r) => r.vehicle_id !== id))
        setExpenses((rows) => rows.filter((r) => r.vehicle_id !== id))
        setIncome((rows) => rows.filter((r) => r.vehicle_id !== id))
        setOdometerReadings((rows) => rows.filter((r) => r.vehicle_id !== id))
        setDriverShifts((rows) => rows.filter((r) => r.vehicle_id !== id))
        setBudgets((rows) => rows.filter((r) => r.vehicle_id !== id))
        setVehicles((rows) => {
          const remaining = rows.filter((r) => r.id !== id)
          setActiveVehicleId((cur) => (cur === id ? remaining[0]?.id ?? null : cur))
          return remaining
        })
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const addFuel = useCallback(
    async (r: Omit<FuelRecord, 'id' | 'user_id' | 'created_at'>): Promise<Result> => {
      try {
        const row = await queries.insert('fuel_records', r) as FuelRecord | undefined
        if (row) {
          setFuel((rows) => [...rows, row])
          // Auto-update vehicle odometer if the new reading is higher
          if (row.odometer && row.vehicle_id) {
            const vehicle = vehicles.find(v => v.id === row.vehicle_id)
            if (vehicle && Number(row.odometer) > Number(vehicle.current_odometer || 0)) {
              await updateVehicle(row.vehicle_id, { current_odometer: Number(row.odometer) })
            }
          }
        }
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [vehicles, updateVehicle],
  )

  const updateFuel = useCallback(
    async (id: string, patch: Partial<FuelRecord>): Promise<Result> => {
      try {
        await queries.update('fuel_records', id, patch)
        patchFuel(id, patch)
        // Auto-update vehicle odometer if the new reading is higher
        if (patch.odometer) {
          const record = fuel.find(r => r.id === id)
          if (record && record.vehicle_id) {
            const vehicle = vehicles.find(v => v.id === record.vehicle_id)
            if (vehicle && Number(patch.odometer) > Number(vehicle.current_odometer || 0)) {
              await updateVehicle(record.vehicle_id, { current_odometer: Number(patch.odometer) })
            }
          }
        }
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchFuel, fuel, vehicles, updateVehicle],
  )

  const deleteFuel = useCallback(
    async (id: string): Promise<Result> => {
      try {
        await queries.delete('fuel_records', id)
        patchFuel(id, {}, true)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchFuel],
  )

  const addSchedule = useCallback(
    async (r: Omit<MaintenanceSchedule, 'id' | 'user_id' | 'created_at'>): Promise<Result> => {
      try {
        const row = await queries.insert('maintenance_schedules', r) as
          | MaintenanceSchedule
          | undefined
        if (row) setSchedules((rows) => [...rows, row])
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const updateSchedule = useCallback(
    async (id: string, patch: Partial<MaintenanceSchedule>): Promise<Result> => {
      try {
        await queries.update('maintenance_schedules', id, patch)
        patchSchedule(id, patch)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchSchedule],
  )

  const deleteSchedule = useCallback(
    async (id: string): Promise<Result> => {
      try {
        await queries.delete('maintenance_schedules', id)
        patchSchedule(id, {}, true)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchSchedule],
  )

  const addServiceRecord = useCallback(
    async (r: Omit<MaintenanceRecord, 'id' | 'user_id' | 'created_at'>): Promise<Result> => {
      try {
        const row = await queries.insert('maintenance_records', r) as
          | MaintenanceRecord
          | undefined
        if (row) {
          setServiceHistory((rows) => [...rows, row])
          // Auto-update vehicle odometer if the new reading is higher
          if (row.odometer && row.vehicle_id) {
            const vehicle = vehicles.find(v => v.id === row.vehicle_id)
            if (vehicle && Number(row.odometer) > Number(vehicle.current_odometer || 0)) {
              await updateVehicle(row.vehicle_id, { current_odometer: Number(row.odometer) })
            }
          }
        }
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [vehicles, updateVehicle],
  )

  const updateServiceRecord = useCallback(
    async (id: string, patch: Partial<MaintenanceRecord>): Promise<Result> => {
      try {
        await queries.update('maintenance_records', id, patch)
        patchServiceRecord(id, patch)
        // Auto-update vehicle odometer if the new reading is higher
        if (patch.odometer) {
          const record = serviceHistory.find(r => r.id === id)
          if (record && record.vehicle_id) {
            const vehicle = vehicles.find(v => v.id === record.vehicle_id)
            if (vehicle && Number(patch.odometer) > Number(vehicle.current_odometer || 0)) {
              await updateVehicle(record.vehicle_id, { current_odometer: Number(patch.odometer) })
            }
          }
        }
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchServiceRecord, serviceHistory, vehicles, updateVehicle],
  )

  const deleteServiceRecord = useCallback(
    async (id: string): Promise<Result> => {
      try {
        await queries.delete('maintenance_records', id)
        patchServiceRecord(id, {}, true)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchServiceRecord],
  )

  const addExpense = useCallback(
    async (r: Omit<ExpenseRecord, 'id' | 'user_id' | 'created_at'>): Promise<Result> => {
      try {
        const row = await queries.insert('expense_records', r) as
          | ExpenseRecord
          | undefined
        if (row) setExpenses((rows) => [...rows, row])
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const updateExpense = useCallback(
    async (id: string, patch: Partial<ExpenseRecord>): Promise<Result> => {
      try {
        await queries.update('expense_records', id, patch)
        patchExpense(id, patch)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchExpense],
  )

  const deleteExpense = useCallback(
    async (id: string): Promise<Result> => {
      try {
        await queries.delete('expense_records', id)
        patchExpense(id, {}, true)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchExpense],
  )

  const setBudget = useCallback(
    async (category: string, amount: number): Promise<Result> => {
      try {
        await queries.upsertBudget(category, amount)
        setBudgets(await queries.budgets())
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const addIncome = useCallback(
    async (r: Omit<IncomeRecord, 'id' | 'user_id' | 'created_at'>): Promise<Result> => {
      try {
        const row = await queries.insert('income_records', r) as
          | IncomeRecord
          | undefined
        if (row) setIncome((rows) => [...rows, row])
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const updateIncome = useCallback(
    async (id: string, patch: Partial<IncomeRecord>): Promise<Result> => {
      try {
        await queries.update('income_records', id, patch)
        patchIncome(id, patch)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchIncome],
  )

  const deleteIncome = useCallback(
    async (id: string): Promise<Result> => {
      try {
        await queries.delete('income_records', id)
        patchIncome(id, {}, true)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [patchIncome],
  )

  const addOdometerReading = useCallback(
    async (r: Omit<OdometerReading, 'id' | 'user_id' | 'created_at'>): Promise<Result> => {
      try {
        const row = await queries.insert('odometer_readings', r) as
          | OdometerReading
          | undefined
        if (row) setOdometerReadings((rows) => [...rows, row])
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const deleteOdometerReading = useCallback(
    async (id: string): Promise<Result> => {
      try {
        await queries.delete('odometer_readings', id)
        setOdometerReadings((rows) => rows.filter((r) => r.id !== id))
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const addDriverShift = useCallback(
    async (r: Omit<DriverShift, 'id' | 'user_id' | 'created_at'>): Promise<Result> => {
      try {
        const row = await queries.insert('driver_shifts', r) as
          | DriverShift
          | undefined
        if (row) setDriverShifts((rows) => [row, ...rows])
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const updateDriverShift = useCallback(
    async (id: string, patch: Partial<DriverShift>): Promise<Result> => {
      try {
        await queries.update('driver_shifts', id, patch)
        setDriverShifts((rows) =>
          rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        )
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const deleteDriverShift = useCallback(
    async (id: string): Promise<Result> => {
      try {
        await queries.delete('driver_shifts', id)
        setDriverShifts((rows) => rows.filter((r) => r.id !== id))
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const saveSettings = useCallback(
    async (patch: Partial<UserSettings>): Promise<Result> => {
      try {
        await queries.updateSettings(patch)
        const s = await queries.settings()
        setSettings(s)
        return { ok: true }
      } catch (e) {
        return { ok: false, error: errMsg(e) }
      }
    },
    [],
  )

  const value: DataCtx = {
    loading,
    reload,
    vehicles,
    activeVehicle,
    activeVehicleId,
    setActiveVehicleId: setActiveVehicleIdPersisted,
    settings,
    saveSettings,
    fuel,
    fuelFor,
    outOfOrderFuel,
    schedules,
    schedulesFor,
    serviceHistory,
    serviceHistoryFor,
    expenses,
    expensesFor,
    budgets,
    setBudget,
    income,
    incomeFor,
    odometerReadings,
    driverShifts,
    addOdometerReading,
    deleteOdometerReading,
    addDriverShift,
    updateDriverShift,
    deleteDriverShift,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    addFuel,
    updateFuel,
    deleteFuel,
    addSchedule,
    updateSchedule,
    deleteSchedule,
    addServiceRecord,
    updateServiceRecord,
    deleteServiceRecord,
    addExpense,
    updateExpense,
    deleteExpense,
    addIncome,
    updateIncome,
    deleteIncome,
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useData(): DataCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useData outside DataProvider')
  return v
}
