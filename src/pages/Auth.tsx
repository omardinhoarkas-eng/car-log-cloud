import { useEffect, useState, type FormEvent } from 'react'
import { Car, Facebook, Loader2 } from 'lucide-react'
import { useAuth } from '../context/auth'
import { useI18n } from '../context/i18n'
import {
  Button,
  Card,
  Field,
  Input,
  useToast,
} from '../components/ui'

export function AuthPage() {
  const { t } = useI18n()
  const { user, loading, configured, signIn, signUp, resetPassword, oauth, updateProfile } =
    useAuth()
  const { toast } = useToast()

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Supabase sends back the hash on the OAuth callback URL — clear it.
  const hadCallback =
    Boolean(new URLSearchParams(window.location.search).get('code')) ||
    Boolean(new URLSearchParams(window.location.search).get('error_description'))

  useEffect(() => {
    if (hadCallback && user && !loading) {
      setNotice(t('Welcome back! Your session was restored.'))
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [hadCallback, user, loading])

  if (loading || !configured) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-sm text-zinc-500 dark:text-zinc-400">
          <Loader2 className="size-5 animate-spin" />
          {configured ? t('Checking your session…') : t('Connecting to Supabase…')}
        </div>
      </div>
    )
  }

  if (user) {
    // Session valid — the guard in App will unmount this page, but guard here too.
    return null
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      if (mode === 'signin') {
        await signIn(email.trim(), password)
        toast(`${t('Signed in as')} ${email.trim()}`)
      } else if (mode === 'signup') {
        await signUp(email.trim(), password, fullName)
        await updateProfile(fullName.trim())
        toast(t('Account created. Check your inbox to verify your email.'))
      } else {
        await resetPassword(email.trim())
        toast(t('Password reset link sent. Check your inbox.'), 'info')
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(
        msg
          .replace(/Supabase error: /i, '')
          .replace(/\s*error:\s*code:\s*/i, '')
          .trim(),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
            <Car className="size-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">{t('Car Log')}</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t('Track every ride, fill-up, and service.')}
          </p>
        </div>

        <Card className="space-y-4">
          <div className="grid grid-cols-1 gap-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => oauth('google')}
            >
              <GIcon /> {t('Sign up with Google')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => oauth('facebook')}
            >
              <Facebook className="size-4 text-sky-600 dark:text-sky-400" />
              {t('Sign up with Facebook')}
            </Button>
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-400 dark:text-zinc-500">
            <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-700" />
            {t('or')}
            <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-700" />
          </div>

          <form onSubmit={submit} className="space-y-3">
            <div
              className="inline-flex w-full rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {(['signin', 'signup'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m)
                    setError(null)
                    setNotice(null)
                  }}
                  className={
                    'flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition ' +
                    (mode === m
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-500 dark:text-zinc-400')
                  }
                >
                  {m === 'signin' ? t('Sign in') : t('Sign up')}
                </button>
              ))}
            </div>

            {mode === 'signup' ? (
              <Field label={t('Full name (optional)')}>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t('e.g. Sara Hassan')}
                  autoComplete="name"
                />
              </Field>
            ) : null}

            <Field label={t('Email')}>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('you@example.com')}
                autoComplete="email"
              />
            </Field>

            {mode !== 'forgot' ? (
              <Field label={t('Password')}>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('At least 6 characters')}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                />
              </Field>
            ) : null}

            {error ? (
              <p className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {error}
              </p>
            ) : null}
            {notice ? (
              <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                {notice}
              </p>
            ) : null}

            <Button type="submit" size="lg" loading={busy} className="w-full">
              {mode === 'signin' ? t('Sign in') : mode === 'signup' ? t('Create account') : t('Send reset link')}
            </Button>

            {mode === 'signin' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('forgot')
                  setError(null)
                }}
                className="w-full text-center text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                {t('Forgot your password?')}
              </button>
            ) : null}
            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => setMode('signin')}
                className="w-full text-center text-xs font-medium text-zinc-500 hover:underline"
              >
                {t('← Back to sign in')}
              </button>
            ) : null}
          </form>
        </Card>

        {!configured ? (
          <p className="mt-4 text-center text-xs text-amber-600 dark:text-amber-400">
            {t('Supabase is not configured — copy .env.example to .env and set the two VITE_SUPABASE_* values.')}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function GIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" aria-hidden>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.19 1.64l3.15-3.15C17.45 2.06 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z"
      />
    </svg>
  )
}
