import { useState, type FormEvent } from 'react'
import { User, Bell, Download, LogOut, Moon, Sun, Save, AlertCircle, Languages } from 'lucide-react'
import { useData } from '../context/data'
import { useAuth } from '../context/auth'
import { useI18n } from '../context/i18n'
import { useTheme } from '../context/theme'
import { useToast } from '../components/ui'
import { Button, Card, CardHeader, Field, Input, PageHeader, Select, Switch } from '../components/ui'
import { CURRENCIES } from '../lib/catalog'
import { formatDate, todayISO } from '../lib/format'
import type { CurrencyCode, DistanceUnit } from '../lib/types'

const DEFAULT_REMINDER_THRESHOLD_KM = 500

export function SettingsPage() {
  const { settings, saveSettings, loading: settingsLoading } = useData()
  const { user, signOut } = useAuth()
  const { toast } = useToast()
  const { t, lang, setLang } = useI18n()

  const [busy, setBusy] = useState(false)
  const [exportBusy, setExportBusy] = useState(false)

  // Form state
  const [currency, setCurrency] = useState<CurrencyCode>(settings?.currency ?? 'EGP')
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>(settings?.distance_unit ?? 'km')
  const [notificationsEnabled, setNotificationsEnabled] = useState(settings?.notifications_enabled ?? true)
  const [browserNotifications, setBrowserNotifications] = useState(settings?.browser_notifications ?? false)
  const [reminderThreshold, setReminderThreshold] = useState(settings?.reminder_threshold_km ?? DEFAULT_REMINDER_THRESHOLD_KM)
  const [profileName, setProfileName] = useState(user?.user_metadata?.full_name ?? '')

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const res = await saveSettings({
      currency,
      distance_unit: distanceUnit,
      notifications_enabled: notificationsEnabled,
      browser_notifications: browserNotifications,
      reminder_threshold_km: reminderThreshold,
    })
    setBusy(false)
    if (res.ok) {
      toast(t('Settings saved'))
    } else {
      toast(res.error, 'error')
    }
  }

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    // Update profile via Supabase auth
    const { updateProfile } = await import('../lib/supabase')
    const res = await updateProfile({ full_name: profileName.trim() })
    setBusy(false)
    if (res.ok) {
      toast(t('Profile updated'))
    } else {
      toast(res.error, 'error')
    }
  }

  const handleExportAll = async () => {
    setExportBusy(true)
    try {
      const { exportAllData } = await import('../lib/exporters')
      await exportAllData()
      toast(t('Data exported'))
    } catch (err) {
      toast(t('Export failed'), 'error')
    } finally {
      setExportBusy(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    toast(t('Signed out'))
  }

  const { theme, toggle } = useTheme()
  const isDark = theme === 'dark'

  return (
    <>
      <PageHeader
        title={t('Settings')}
        subtitle={t('Manage preferences, profile, and account')}
      />

      {/* Language */}
      <Card className="mt-4">
        <CardHeader
          title={t('Language')}
          subtitle={t('Choose the interface language')}
          right={<Languages className="size-5 text-faint" />}
        />
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={lang === 'en' ? 'primary' : 'outline'}
            onClick={() => setLang('en')}
            className="w-full"
          >
            English
          </Button>
          <Button
            variant={lang === 'ar' ? 'primary' : 'outline'}
            onClick={() => setLang('ar')}
            className="w-full"
            dir="rtl"
          >
            {t('العربية')}
          </Button>
        </div>
      </Card>

      {/* Theme & General */}
      <Card className="mt-4">
        <CardHeader title={t('Appearance')} subtitle={t('Theme and display preferences')} />
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-ink">{t('Dark mode')}</p>
              <p className="text-sm text-muted">
                {t('Switch between light and dark theme')}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={toggle}
              className="gap-2"
            >
              {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
              {isDark ? t('Light') : t('Dark')}
            </Button>
          </div>

          <div className="border-t border-hair pt-4">
            <Field label={t('Currency')}>
              <Select value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="border-t border-hair pt-4">
            <Field label={t('Distance Unit')}>
              <Select value={distanceUnit} onChange={(e) => setDistanceUnit(e.target.value as DistanceUnit)}>
                <option value="km">{t('Kilometers (km)')}</option>
                <option value="mi">{t('Miles (mi)')}</option>
              </Select>
            </Field>
          </div>
        </div>
      </Card>

      {/* Notifications */}
      <Card className="mt-4">
        <CardHeader title={t('Notifications')} subtitle={t('Configure reminder preferences')} />
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-ink">{t('In-app notifications')}</p>
              <p className="text-sm text-muted">
                {t('Show maintenance reminders in the app')}
              </p>
            </div>
            <Switch
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
            />
          </div>

          <div className="border-t border-hair pt-4 flex items-center justify-between">
            <div>
              <p className="font-medium text-ink">{t('Browser notifications')}</p>
              <p className="text-sm text-muted">
                {t('Request permission for system notifications')}
              </p>
            </div>
            <Switch
              checked={browserNotifications}
              onChange={(e) => setBrowserNotifications(e.target.checked)}
              disabled={!notificationsEnabled}
            />
          </div>

          <div className="border-t border-hair pt-4">
            <Field label={t('Reminder Threshold (km)')}>
              <Input
                type="number"
                min={100}
                max={5000}
                step={100}
                value={reminderThreshold}
                onChange={(e) => setReminderThreshold(parseInt(e.target.value, 10) || DEFAULT_REMINDER_THRESHOLD_KM)}
                placeholder="500"
              />
              <p className="text-xs text-muted mt-1">
                {t('Maintenance items within this many km of their due point will show as "Approaching"')}
              </p>
            </Field>
          </div>
        </div>
      </Card>

      {/* Profile */}
      <Card className="mt-4">
        <CardHeader title={t('Profile')} subtitle={t('Your account information')} />
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <Field label={t('Display Name')}>
            <Input
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder={t('Your name')}
            />
          </Field>
          <div className="flex items-center gap-2 text-sm text-muted">
            <User className="size-4" />
            <span>{t('Email')}: {user?.email ?? t('Not available')}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted">
            <User className="size-4" />
            <span>{t('Member since')}: {user?.created_at ? formatDate(user.created_at.split('T')[0]) : '—'}</span>
          </div>
          <Button type="submit" loading={busy} className="w-full sm:w-auto">
            <Save className="size-3.5 ms-1.5" /> {t('Save Profile')}
          </Button>
        </form>
      </Card>

      {/* Data Export */}
      <Card className="mt-4">
        <CardHeader title={t('Data')} subtitle={t('Export all your data')} />
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="font-medium text-ink">{t('Export everything')}</p>
            <p className="text-sm text-muted">
              {t('Download a ZIP with CSV files for all vehicles, fuel, maintenance, expenses, and income')}
            </p>
          </div>
          <Button onClick={handleExportAll} loading={exportBusy} variant="outline">
            <Download className="size-3.5 ms-1.5" /> {t('Export All Data')}
          </Button>
        </div>
      </Card>

      {/* Danger Zone */}
      <Card className="mt-4 border-neg bg-negSoft">
        <CardHeader
          title={t('Danger Zone')}
          subtitle={t('Irreversible actions')}
          right={<AlertCircle className="size-5 text-neg" />}
        />
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium text-neg">{t('Sign out')}</p>
            <p className="text-sm text-muted">
              {t("Sign out of your account. You'll need to sign in again to access your data.")}
            </p>
          </div>
          <Button variant="destructive" onClick={handleSignOut}>
            <LogOut className="size-3.5 ms-1.5" /> {t('Sign Out')}
          </Button>
        </div>
      </Card>

      <div className="mt-6 text-center text-xs text-faint">
        <p>{t('Car Log — Cloud Edition')}</p>
        <p>{t('All data is stored securely in your Supabase project with Row Level Security.')}</p>
      </div>
    </>
  )
}