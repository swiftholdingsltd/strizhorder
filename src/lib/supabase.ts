import { createClient } from '@supabase/supabase-js'

// Public Supabase project URL & publishable key (safe for browser clients; protected by PostgreSQL RLS)
const DEFAULT_SUPABASE_URL = 'https://ijtxnhrstcezrbsqqaor.supabase.co'
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_NcbgCrjPgPkUUFs22qswog_hVLi2ztb'

const projectUrl = (import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim()
const publishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  DEFAULT_SUPABASE_PUBLISHABLE_KEY
).trim()

let persistentSession = true

const authStorage = {
  getItem: (key: string) => (persistentSession ? localStorage : sessionStorage).getItem(key),
  setItem: (key: string, value: string) => (persistentSession ? localStorage : sessionStorage).setItem(key, value),
  removeItem: (key: string) => {
    localStorage.removeItem(key)
    sessionStorage.removeItem(key)
  },
}

export function setAuthRemember(remember: boolean) {
  persistentSession = remember
}

export const supabase = projectUrl && publishableKey
  ? createClient(projectUrl, publishableKey, {
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null
