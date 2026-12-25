import { supabase } from './supabase'
import type { BusinessBillingStatus, DbSubscriptionPlan } from './tempAccessPolicy'

async function getAccessToken(): Promise<string> {
  if (!supabase) throw new Error('Supabase client is not configured.')
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('You must be signed in to continue.')
  return token
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await getAccessToken()
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  })
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { error: text }
  }
  if (!res.ok) {
    const msg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`
    throw new Error(msg)
  }
  return data as T
}

// ============================================================================
// CUSTOMER BILLING & 48-HOUR TEMPORARY ACCESS API CLIENT
// ============================================================================
export async function fetchBusinessBillingStatus(businessId: string): Promise<BusinessBillingStatus> {
  return apiFetch<BusinessBillingStatus>(`/api/billing/${encodeURIComponent(businessId)}/status`)
}

export type SubmitPaymentInput = {
  planCode: string
  submittedAmountUgx: number
  paymentMethod: string
  transactionReference: string
  evidenceUrl?: string
  notes?: string
}

export type SubmitPaymentResponse = {
  payment_id: string
  verification_status: 'pending'
  eligibility_outcome: 'granted' | 'monthly_limit_reached' | 'already_active_grant'
  temporary_access_granted: boolean
  temporary_grant_id: string | null
  granted_at: string | null
  expires_at: string | null
  monthly_grants_used: number
  monthly_grants_limit: number
  monthly_grants_remaining: number
  kampala_month: string
  message: string
  server_now: string
}

export async function submitSubscriptionPayment(
  businessId: string,
  input: SubmitPaymentInput,
): Promise<SubmitPaymentResponse> {
  return apiFetch<SubmitPaymentResponse>(`/api/billing/${encodeURIComponent(businessId)}/payments`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function downgradeBusinessToFree(businessId: string): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/api/billing/${encodeURIComponent(businessId)}/downgrade-free`, {
    method: 'POST',
  })
}

export async function createCustomerSupportTicket(input: {
  businessId: string
  subject: string
  category: string
  priority: string
  body: string
}): Promise<{ ok: boolean; ticket_id: string }> {
  return apiFetch<{ ok: boolean; ticket_id: string }>('/api/support/tickets', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

// ============================================================================
// SUPERADMIN API CLIENT (All routes enforce backend platform_admins RBAC)
// ============================================================================
export type AdminProfile = {
  id: string
  user_id: string
  email: string
  full_name: string
  role: 'superadmin' | 'billing_admin' | 'support_admin'
  status: 'active' | 'suspended'
  mfa_required: boolean
}

export type SuperadminOverview = {
  server_now: string
  kampala_month: string
  metrics: {
    total_businesses: number
    active_businesses: number
    suspended_businesses: number
    total_users: number
    active_subscriptions: number
    free_plan_businesses: number
    starter_plan_businesses: number
    business_plan_businesses: number
    pending_payments: number
    verified_payments: number
    rejected_payments: number
    active_temp_grants: number
    expired_temp_grants: number
    monthly_verified_revenue_ugx: number
    total_verified_revenue_ugx: number
    total_orders: number
    open_tickets: number
  }
  plan_breakdown: Array<{ code: string; name: string; count: number }>
  growth: Array<{ bucket_date: string; label: string; businesses: number; subscriptions: number; revenue_ugx: number }>
  recent_businesses: Array<{
    id: string
    name: string
    owner: string
    plan_code: string
    plan_name: string
    status: string
    created_at: string
  }>
  pending_payments: Array<{
    id: string
    business_id: string
    business_name: string
    plan_code: string
    plan_name: string
    amount_ugx: number
    payment_method: string
    reference: string
    submitted_at: string
  }>
  active_temp_grants: Array<{
    id: string
    business_id: string
    business_name: string
    plan_code: string
    plan_name: string
    granted_at: string
    expires_at: string
    status: string
    monthly_used: number
  }>
  recent_activity: Array<{
    id: string
    action: string
    entity_type: string
    entity_id: string | null
    reason: string | null
    outcome: string
    business_name: string | null
    created_at: string
    metadata: Record<string, unknown>
  }>
}

export type AdminBusinessRow = {
  id: string
  name: string
  owner_id: string
  owner_full_name: string
  email: string
  phone: string
  category: string
  city: string
  country: string
  account_status: 'active' | 'suspended'
  suspended_at: string | null
  suspended_reason: string | null
  created_at: string
  last_activity_at: string
  plan_code: string
  plan_name: string
  subscription_status: string
  subscription_started_at: string | null
  subscription_expires_at: string | null
  order_count: number
  customer_count: number
  product_count: number
  has_active_temp_grant: boolean
}

export type AdminUserRow = {
  id: string
  email: string | null
  phone: string | null
  full_name: string
  is_verified: boolean
  created_at: string
  last_sign_in_at: string | null
  account_status: 'active' | 'suspended'
  primary_role: string
  is_platform_admin: boolean
  businesses: Array<{ business_id: string; business_name: string; role: string }>
}

export type AdminPaymentRow = {
  id: string
  business_id: string
  business_name: string
  business_owner: string
  business_email: string
  plan_code: string
  plan_name: string
  expected_amount_ugx: number
  submitted_amount_ugx: number
  payment_method: string
  reference: string | null
  evidence_url: string | null
  notes: string | null
  verification_status: 'pending' | 'verified' | 'rejected' | 'expired' | 'refunded'
  submitted_at: string
  verified_at: string | null
  rejection_reason: string | null
  info_request_note: string | null
  temporary_access_granted: boolean
  temp_grant_id: string | null
  temp_grant_status: string | null
  temp_granted_at: string | null
  temp_expires_at: string | null
  temp_remaining_seconds: number
  monthly_grants_used: number
  monthly_grants_limit: number
}

export type AdminTempGrantRow = {
  id: string
  business_id: string
  business_name: string
  business_owner: string
  payment_id: string
  payment_reference: string | null
  payment_status: string
  plan_code: string
  plan_name: string
  granted_at: string
  expires_at: string
  status: 'active' | 'expired' | 'revoked' | 'converted'
  revoked_at: string | null
  revoked_reason: string | null
  converted_at: string | null
  remaining_seconds: number
  monthly_grants_used: number
  monthly_grants_limit: number
}

export type AdminRevenueReport = {
  currency: string
  from: string
  to: string
  summary: {
    verified_revenue_ugx: number
    verified_count: number
    pending_amount_ugx: number
    pending_count: number
    rejected_amount_ugx: number
    rejected_count: number
    refunded_amount_ugx: number
  }
  by_plan: Array<{ plan_code: string; plan_name: string; payments: number; revenue_ugx: number }>
  by_method: Array<{ payment_method: string; payments: number; revenue_ugx: number }>
  expirations: Array<{ id: string; business_name: string; plan_name: string; expires_at: string; status: string }>
}

export type AdminAuditLogRow = {
  id: string
  business_id: string | null
  business_name: string | null
  actor_id: string | null
  actor_role: string
  action: string
  entity_type: string
  entity_id: string | null
  reason: string | null
  outcome: 'success' | 'denied' | 'failed'
  metadata: Record<string, unknown>
  created_at: string
}

export type AdminSupportTicket = {
  id: string
  business_id: string
  business_name: string
  owner_full_name: string
  business_email: string
  subject: string
  category: string
  priority: string
  status: string
  assigned_admin_id: string | null
  created_at: string
  updated_at: string
  messages: Array<{
    id: string
    sender_role: 'customer' | 'admin'
    body: string
    is_internal: boolean
    created_at: string
  }>
}

export type PlatformSettingsData = {
  id: number
  platform_name: string
  support_email: string
  default_currency: string
  default_timezone: string
  temp_access_duration_hours: number
  temp_access_monthly_limit: number
  grace_period_days: number
  payment_instructions: string
  notify_on_payment_submit: boolean
  notify_on_temp_expiry: boolean
  maintenance_mode: boolean
}

export const superadminApi = {
  verifySession: () => apiFetch<{ authorized: boolean; admin?: AdminProfile; reason?: string }>('/api/superadmin/me'),
  getOverview: (days = 30) => apiFetch<SuperadminOverview>(`/api/superadmin/overview?days=${days}`),
  listBusinesses: (search = '', status = 'all', plan = 'all') =>
    apiFetch<{ businesses: AdminBusinessRow[]; server_now: string }>(
      `/api/superadmin/businesses?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}&plan=${encodeURIComponent(plan)}`,
    ),
  getBusinessDetail: (id: string) =>
    apiFetch<{
      business: Record<string, unknown>
      subscription: Record<string, unknown> | null
      entitlements: Record<string, unknown> | null
      payments: Array<Record<string, unknown>>
      temporary_grants: Array<Record<string, unknown>>
      team: Array<Record<string, unknown>>
      activity: Array<Record<string, unknown>>
    }>(`/api/superadmin/businesses/${encodeURIComponent(id)}`),
  setBusinessStatus: (id: string, status: 'active' | 'suspended', reason: string) =>
    apiFetch<{ ok: boolean }>(`/api/superadmin/businesses/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, reason }),
    }),
  listUsers: (search = '') =>
    apiFetch<{ users: AdminUserRow[] }>(`/api/superadmin/users?search=${encodeURIComponent(search)}`),
  listPayments: (status = 'all', search = '') =>
    apiFetch<{ payments: AdminPaymentRow[]; server_now: string; kampala_month: string }>(
      `/api/superadmin/payments?status=${encodeURIComponent(status)}&search=${encodeURIComponent(search)}`,
    ),
  approvePayment: (id: string, note?: string, notifyEmail?: string) =>
    apiFetch<{ ok: boolean; subscription_started_at: string; subscription_expires_at: string }>(
      `/api/superadmin/payments/${encodeURIComponent(id)}/approve`,
      { method: 'POST', body: JSON.stringify({ note, notifyEmail }) },
    ),
  rejectPayment: (id: string, reason: string, notifyEmail?: string) =>
    apiFetch<{ ok: boolean }>(`/api/superadmin/payments/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason, notifyEmail }),
    }),
  requestPaymentInfo: (id: string, note: string) =>
    apiFetch<{ ok: boolean }>(`/api/superadmin/payments/${encodeURIComponent(id)}/request-info`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  listTempGrants: (status = 'all', search = '') =>
    apiFetch<{ grants: AdminTempGrantRow[]; server_now: string; kampala_month: string }>(
      `/api/superadmin/temp-grants?status=${encodeURIComponent(status)}&search=${encodeURIComponent(search)}`,
    ),
  revokeTempGrant: (id: string, reason: string) =>
    apiFetch<{ ok: boolean }>(`/api/superadmin/temp-grants/${encodeURIComponent(id)}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  listPlansAndSubs: () =>
    apiFetch<{ plans: DbSubscriptionPlan[]; subscriptions: Array<Record<string, unknown>>; server_now: string }>(
      '/api/superadmin/plans',
    ),
  upsertPlan: (payload: Record<string, unknown>) =>
    apiFetch<{ ok: boolean; code: string }>('/api/superadmin/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getRevenueReport: (from?: string, to?: string) =>
    apiFetch<AdminRevenueReport>(
      `/api/superadmin/revenue?from=${encodeURIComponent(from || '')}&to=${encodeURIComponent(to || '')}`,
    ),
  downloadRevenueCsv: async (status = 'all') => {
    const token = await getAccessToken()
    const res = await fetch(`/api/superadmin/revenue.csv?status=${encodeURIComponent(status)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) throw new Error('Unable to export CSV report.')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'strizh-subscription-payments.csv'
    a.click()
    URL.revokeObjectURL(url)
  },
  listAuditLogs: (action = 'all', limit = 100) =>
    apiFetch<{ logs: AdminAuditLogRow[] }>(`/api/superadmin/audit-logs?action=${encodeURIComponent(action)}&limit=${limit}`),
  listSupportTickets: (status = 'all') =>
    apiFetch<{ tickets: AdminSupportTicket[] }>(`/api/superadmin/support?status=${encodeURIComponent(status)}`),
  replySupportTicket: (id: string, body: string, isInternal: boolean, status?: string) =>
    apiFetch<{ ok: boolean }>(`/api/superadmin/support/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      body: JSON.stringify({ body, isInternal, status }),
    }),
  getPlatformSettings: async (): Promise<PlatformSettingsData> => {
    if (!supabase) throw new Error('Supabase client not configured.')
    const { data, error } = await supabase.from('platform_settings').select('*').eq('id', 1).single()
    if (error || !data) throw new Error(error?.message || 'Unable to load platform settings.')
    return data as PlatformSettingsData
  },
  updatePlatformSettings: (payload: Partial<PlatformSettingsData>) =>
    apiFetch<PlatformSettingsData>('/api/superadmin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
}
