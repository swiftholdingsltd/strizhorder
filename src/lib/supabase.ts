import { createClient } from '@supabase/supabase-js'

const projectUrl = import.meta.env.VITE_SUPABASE_URL
const anonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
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
