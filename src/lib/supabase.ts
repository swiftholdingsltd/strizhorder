import { createClient } from '@supabase/supabase-js'

// Public Supabase project URL & anon key (safe for browser clients; protected by PostgreSQL RLS)
const DEFAULT_SUPABASE_URL = 'https://xcsfnejsowjbudvzzpis.supabase.co'
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhjc2ZuZWpzb3dqYnVkdnp6cGlzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxNDk1MDgsImV4cCI6MjExMzcyNTUwOH0.RL9eIMi6cdZi09icfkyuwN5jYuePuFkmAhEAJlAkPDI'

const projectUrl = (import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL).trim()
const anonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  DEFAULT_SUPABASE_ANON_KEY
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

export const supabase = projectUrl && anonKey
  ? createClient(projectUrl, anonKey, {
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null
