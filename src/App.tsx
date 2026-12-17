import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ThemeProvider, useTheme } from './context/theme'
import { I18nProvider, useI18n } from './context/i18n'
import { AuthProvider, useAuth } from './context/auth'
import { DataProvider, useData } from './context/data'
import { ToastProvider, useToast } from './components/ui'
import { Layout } from './components/layout'
import { AuthPage as Auth } from './pages/Auth'
import { Dashboard } from './pages/Dashboard'
import { FuelPage as Fuel } from './pages/Fuel'
import { MaintenancePage as Maintenance } from './pages/Maintenance'
import { ExpensesPage as Expenses } from './pages/Expenses'
import { IncomePage as Income } from './pages/Income'
import { ReportsPage as Reports } from './pages/Reports'
import { ProfitabilityPage as Profitability } from './pages/Profitability'
import { ChatPage as Chat } from './pages/Chat'
import { VehiclesPage as Vehicles } from './pages/Vehicles'
import { SettingsPage as Settings } from './pages/Settings'
import type { View } from './lib/types'
import { clsx } from 'clsx'

// ---------------------------------------------------------------- App inner (with all providers)
function AppInner() {
  const { loading: authLoading, user } = useAuth()
  const { t } = useI18n()
  const location = useLocation()
  const navigate = useNavigate()

  // Strip a leading "/" from the path: "/fuel" -> "fuel" (matches); "dashboard" stays (no match). Tester: https://regex101.com/?regex=%5E%5C%2F
  const path = location.pathname.replace(/^\//, '')
  const view: View = (['dashboard', 'fuel', 'maintenance', 'expenses', 'income', 'reports', 'profitability', 'chat', 'vehicles', 'settings'] as View[]).includes(path as View)
    ? (path as View)
    : 'dashboard'

  // After OAuth the URL keeps ?code=…&state=… — strip it once signed in so a refresh
  // re-loads the SPA instead of re-exchanging a single-use PKCE code.
  useEffect(() => {
    if (user && location.search) {
      navigate(location.pathname, { replace: true })
    }
  }, [user, location.search, navigate])

  // Gate rendering until auth is resolved
  if (authLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
          <span className="size-4 animate-spin" role="status">
            <svg
              className="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
              <path
                d="M12 2a10 10 0 0 1 10 10"
                strokeLinecap="round"
              />
            </svg>
          </span>
          {t('Loading…')}
        </div>
      </div>
    )
  }

  // Not signed in -> Auth page
  if (!user) {
    return <Auth />
  }

  // Signed in -> main app with layout
  return (
    <DataProvider>
      <Layout
        view={view}
        onView={(v: View) => navigate(v)}
        onAddVehicle={() => navigate('vehicles?add=1')}
      >
        <Routes>
          <Route path="dashboard" element={<Dashboard onGoToVehicle={() => navigate('vehicles?add=1')} />} />
          <Route path="fuel" element={<Fuel onGoToVehicle={() => navigate('vehicles?add=1')} />} />
          <Route path="maintenance" element={<Maintenance onGoToVehicle={() => navigate('vehicles?add=1')} />} />
          <Route path="expenses" element={<Expenses onGoToVehicle={() => navigate('vehicles?add=1')} />} />
          <Route path="income" element={<Income onGoToVehicle={() => navigate('vehicles?add=1')} />} />
          <Route path="reports" element={<Reports onGoToVehicle={() => navigate('vehicles?add=1')} />} />
          <Route path="profitability" element={<Profitability onGoToVehicle={() => navigate('vehicles?add=1')} />} />
          <Route path="chat" element={<Chat />} />
          <Route path="vehicles" element={<Vehicles onGoToDashboard={() => navigate('dashboard')} />} />
          <Route path="settings" element={<Settings />} />
          <Route path="/" element={<Navigate to="dashboard" replace />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
        </Routes>
      </Layout>
    </DataProvider>
  )
}

// ---------------------------------------------------------------- Top-level App
export default function App() {
  const [themeReady, setThemeReady] = useState(false)

  // Avoid flash of wrong theme by deferring render until ThemeProvider has applied the class
  useEffect(() => {
    setThemeReady(true)
  }, [])

  if (!themeReady) {
    return (
      <div className="min-h-dvh bg-zinc-50 dark:bg-zinc-950" />
    )
  }

  return (
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <AppInner />
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  )
}