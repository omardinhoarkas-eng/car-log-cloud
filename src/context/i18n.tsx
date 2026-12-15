import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { ar } from '../i18n/translations'

export type Lang = 'en' | 'ar'

interface I18nContextValue {
  lang: Lang
  setLang: (l: Lang) => void
  /** 'rtl' when Arabic is active */
  dir: 'ltr' | 'rtl'
  /** Translate a UI string. Keys are the English source text; unknown keys fall back to the key itself. */
  t: (key: string) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

const STORAGE_KEY = 'carlog.lang'

function readStoredLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'ar' ? 'ar' : 'en'
  } catch {
    return 'en'
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readStoredLang)

  useEffect(() => {
    const dir = lang === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    try {
      localStorage.setItem(STORAGE_KEY, lang)
    } catch {
      /* storage unavailable — language still applies for this session */
    }
  }, [lang])

  const setLang = useCallback((l: Lang) => setLangState(l), [])

  const t = useCallback(
    (key: string) => (lang === 'ar' ? (ar[key] ?? key) : key),
    [lang],
  )

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, dir: lang === 'ar' ? 'rtl' : 'ltr', t }),
    [lang, setLang, t],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
