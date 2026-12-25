/**
 * STRIZH Orders — 48-Hour Payment Verification Temporary Access Policy Module
 * Shared, deterministic helpers for Africa/Kampala month bounds, server-synced
 * countdowns, CSV escaping, and entitlement resolution rules.
 */

export const TEMP_ACCESS_DURATION_HOURS = 48
export const TEMP_ACCESS_DURATION_MS = TEMP_ACCESS_DURATION_HOURS * 60 * 60 * 1000
export const TEMP_ACCESS_MONTHLY_LIMIT = 5
export const KAMPALA_UTC_OFFSET_MS = 3 * 60 * 60 * 1000 // Africa/Kampala = UTC+3 (no DST)

export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'expired' | 'refunded'
export type TempGrantStatus = 'active' | 'expired' | 'revoked' | 'converted'
export type AccessSource = 'paid_subscription' | 'temporary_access' | 'free'

export type EffectiveEntitlements = {
  effective_plan_code: string
  effective_plan_name: string
  access_source: AccessSource
  is_temporary: boolean
  temp_grant_id: string | null
  temp_granted_at: string | null
  temp_expires_at: string | null
  paid_plan_code: string
  paid_status: string
  paid_started_at: string | null
  paid_expires_at: string | null
  max_products: number | null
  max_customers: number | null
  max_monthly_orders: number | null
  max_team_members: number
  can_export: boolean
  has_advanced_reports: boolean
  has_staff_roles: boolean
  has_audit_logs: boolean
  has_priority_support: boolean
  server_now: string
}

export type ActiveTemporaryGrant = {
  id: string
  payment_id: string
  plan_code: string
  plan_name: string
  granted_at: string
  expires_at: string
  status: TempGrantStatus
  revoked_at?: string | null
  revoked_reason?: string | null
  converted_at?: string | null
  submitted_amount_ugx: number
  payment_method: string
  reference: string
  verification_status: VerificationStatus
  rejection_reason?: string | null
  info_request_note?: string | null
}

export type SubscriptionPaymentItem = {
  id: string
  plan_code: string
  plan_name: string
  expected_amount_ugx: number
  submitted_amount_ugx: number
  amount_ugx: number
  payment_method: string
  reference: string | null
  evidence_url: string | null
  notes: string | null
  verification_status: VerificationStatus
  submitted_at: string
  verified_at: string | null
  rejection_reason: string | null
  info_request_note: string | null
  temporary_access_granted: boolean
  temporary_access_grant_id: string | null
}

export type DbSubscriptionPlan = {
  code: string
  name: string
  short_name: string
  tagline: string
  price_ugx: number
  billing_duration_days: number
  max_products: number | null
  max_customers: number | null
  max_monthly_orders: number | null
  max_team_members: number
  can_export: boolean
  has_advanced_reports: boolean
  has_staff_roles: boolean
  has_audit_logs: boolean
  has_priority_support: boolean
  features: string[]
  is_active: boolean
  apply_changes_to_existing?: boolean
  active_subscribers?: number
  sort_order: number
}

export type BusinessBillingStatus = {
  server_now: string
  entitlements: EffectiveEntitlements
  monthly_grants_used: number
  monthly_grants_limit: number
  monthly_grants_remaining: number
  kampala_month: string
  active_temporary_grant: ActiveTemporaryGrant | null
  latest_temporary_grant: ActiveTemporaryGrant | null
  payments: SubscriptionPaymentItem[]
  plans: DbSubscriptionPlan[]
  payment_instructions: string
  temp_access_duration_hours: number
}

/**
 * Returns the exact UTC start & end timestamps of the Africa/Kampala calendar month
 * containing `atUtc`. Africa/Kampala is permanently UTC+3 with zero DST transitions.
 */
export function getKampalaMonthBounds(atUtc: Date): { monthStartUtc: Date; monthEndUtc: Date; label: string } {
  const kampalaMs = atUtc.getTime() + KAMPALA_UTC_OFFSET_MS
  const kampalaDate = new Date(kampalaMs)
  const year = kampalaDate.getUTCFullYear()
  const month = kampalaDate.getUTCMonth() // 0-indexed

  const monthStartUtc = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0) - KAMPALA_UTC_OFFSET_MS)
  const monthEndUtc = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0, 0) - KAMPALA_UTC_OFFSET_MS)

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ]
  return {
    monthStartUtc,
    monthEndUtc,
    label: `${monthNames[month]} ${year}`,
  }
}

/**
 * Computes remaining seconds using server-synchronized clock offset so client
 * clock tampering cannot spoof the displayed countdown.
 */
export function computeRemainingSeconds(expiresAtIso: string, serverNowMs: number): number {
  const expMs = Date.parse(expiresAtIso)
  if (!Number.isFinite(expMs)) return 0
  return Math.max(0, Math.floor((expMs - serverNowMs) / 1000))
}

export function formatRemainingDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  if (safe <= 0) return 'Expired'
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`
}

export function formatKampalaDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('en-UG', {
    timeZone: 'Africa/Kampala',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d) + ' EAT'
}

export function toCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  return [headers.map(toCsvCell).join(','), ...rows.map((r) => r.map(toCsvCell).join(','))].join('\n')
}
