import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { supabase, supabaseConfigured } from '../lib/supabase'
import type { User } from '@supabase/supabase-js'

type OAuthProvider = 'google' | 'facebook'

interface AuthCtx {
  user: User | null
  loading: boolean
  configured: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, fullName: string) => Promise<void>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  oauth: (provider: OAuthProvider) => void
  updateProfile: (fullName: string) => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    let alive = true
    ;(async () => {
      const { data } = await supabase.auth.getSession()
      if (!alive) return
      setUser(data.session?.user ?? null)
      setLoading(false)
    })()
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      if (alive) setUser(session?.user ?? null)
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }, [])

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    if (!supabase) return
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName.trim() || undefined } },
    })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
  }, [])

  const resetPassword = useCallback(async (email: string) => {
    if (!supabase) return
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/`,
    })
    if (error) throw error
  }, [])

  const oauth = useCallback((provider: OAuthProvider) => {
    if (!supabase) return
    supabase.auth.signInWithOAuth({
      provider,
      options: {
        // Always land on the app root after OAuth so the SPA route resolves;
        // the dirty ?code/ ?state params are then stripped by App's effect.
        redirectTo: window.location.origin + '/',
      },
    })
  }, [])

  const updateProfile = useCallback(async (fullName: string) => {
    if (!supabase) return
    const { error } = await supabase.auth.updateUser({
      data: { full_name: fullName },
    })
    if (error) throw error
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      configured: supabaseConfigured,
      signIn,
      signUp,
      signOut,
      resetPassword,
      oauth,
      updateProfile,
    }),
    [user, loading, signIn, signUp, signOut, resetPassword, oauth, updateProfile],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth(): AuthCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth outside AuthProvider')
  return v
}
