import { Hono, type Context } from 'hono'
import { Webhook } from 'standardwebhooks'

function toCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value)
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

function buildCsv(headers: string[], rows: unknown[][]): string {
  return [headers.map(toCsvCell).join(','), ...rows.map((r) => r.map(toCsvCell).join(','))].join('\n')
}

type WorkerBindings = {
  SUPABASE_URL?: string
  SUPABASE_ANON_KEY?: string
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
  YOOLO_API_KEY?: string
  YOOLO_SENDER?: string
  SEND_SMS_HOOK_SECRET?: string
  BREVO_API_KEY?: string
  BREVO_SMTP_HOST?: string
  BREVO_SMTP_PORT?: string
  BREVO_SMTP_LOGIN?: string
  BREVO_SENDER_EMAIL?: string
  BREVO_SENDER_NAME?: string
  SEND_EMAIL_HOOK_SECRET?: string
  R2_PUBLIC_BASE_URL?: string
  MEDIA_BUCKET?: {
    put: (key: string, value: ArrayBuffer | ReadableStream, options?: { httpMetadata?: { contentType?: string } }) => Promise<unknown>
    get: (key: string) => Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>
  }
}

type SmsHookEvent = {
  user: { phone?: string }
  sms: { otp?: string }
}

type EmailHookEvent = {
  user: { email?: string; new_email?: string }
  email_data: { email_action_type?: string; token?: string; token_new?: string }
}

type AppContext = Context<{ Bindings: WorkerBindings }>

const app = new Hono<{ Bindings: WorkerBindings }>()

// ----------------------------------------------------------------------------
// SUPABASE JWT + RPC HELPER (Enforces real Supabase Auth & Postgres RLS/RBAC)
// ----------------------------------------------------------------------------
// Public Supabase project URL & anon key fallback (protected by PostgreSQL RLS)
const DEFAULT_SUPABASE_URL = 'https://xcsfnejsowjbudvzzpis.supabase.co'
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhjc2ZuZWpzb3dqYnVkdnp6cGlzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxNDk1MDgsImV4cCI6MjExMzcyNTUwOH0.RL9eIMi6cdZi09icfkyuwN5jYuePuFkmAhEAJlAkPDI'

function getSupabaseConfig(context: AppContext) {
  const url = (context.env.SUPABASE_URL || context.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL)
    .trim()
    .replace(/\/$/, '')
  const anonKey = (
    context.env.SUPABASE_ANON_KEY ||
    context.env.VITE_SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_ANON_KEY
  ).trim()
  return { url, anonKey }
}

function extractBearerToken(context: AppContext): string | null {
  const auth = context.req.header('Authorization') || context.req.header('authorization') || ''
  if (!auth.startsWith('Bearer ')) return null
  const token = auth.slice(7).trim()
  return token.length > 20 ? token : null
}

async function callSupabaseRpc<T = unknown>(
  context: AppContext,
  token: string,
  rpcName: string,
  params: Record<string, unknown> = {},
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const { url, anonKey } = getSupabaseConfig(context)
  if (!url || !anonKey) {
    return { ok: false, status: 503, error: 'Backend Supabase URL/Key not configured in Worker environment.' }
  }

  try {
    const res = await fetch(`${url}/rest/v1/rpc/${rpcName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(12_000),
    })

    const text = await res.text()
    let parsed: unknown = null
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {
      parsed = { message: text }
    }

    if (!res.ok) {
      const errMsg =
        (parsed && typeof parsed === 'object' && 'message' in parsed && typeof (parsed as { message: unknown }).message === 'string'
          ? (parsed as { message: string }).message
          : null) || `Request failed (${res.status})`
      const mappedStatus = errMsg.startsWith('UNAUTHORIZED')
        ? 401
        : errMsg.startsWith('FORBIDDEN')
          ? 403
          : errMsg.startsWith('NOT_FOUND')
            ? 404
            : errMsg.startsWith('DUPLICATE_') || errMsg.startsWith('PAYMENT_NOT_PENDING') || errMsg.startsWith('GRANT_NOT_ACTIVE')
              ? 409
              : errMsg.startsWith('INVALID_') || errMsg.startsWith('REASON_REQUIRED') || errMsg.startsWith('NOTE_REQUIRED')
                ? 400
                : res.status
      return { ok: false, status: mappedStatus, error: errMsg }
    }

    return { ok: true, data: parsed as T }
  } catch {
    return { ok: false, status: 502, error: 'Unable to reach Supabase backend.' }
  }
}

async function sendOptionalBrevoEmail(
  context: AppContext,
  toEmail: string,
  subject: string,
  textContent: string,
) {
  const { BREVO_API_KEY, BREVO_SENDER_EMAIL, BREVO_SMTP_LOGIN, BREVO_SENDER_NAME = 'STRIZH Orders' } = context.env
  const senderEmail = BREVO_SENDER_EMAIL || BREVO_SMTP_LOGIN
  if (!BREVO_API_KEY || !senderEmail || !toEmail) return
  try {
    await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': BREVO_API_KEY },
      body: JSON.stringify({
        sender: { name: BREVO_SENDER_NAME, email: senderEmail },
        to: [{ email: toEmail }],
        subject,
        textContent,
      }),
      signal: AbortSignal.timeout(6_000),
    })
  } catch {
    // Non-blocking notification email
  }
}

// ----------------------------------------------------------------------------
// HEALTH CHECK
// ----------------------------------------------------------------------------
app.get('/api/health', (context) =>
  context.json({ status: 'ok', service: 'strizhqueue-api', server_now: new Date().toISOString() }),
)

// Helper for public (no-login) Supabase RPCs (strictly guarded inside Postgres)
async function callPublicSupabaseRpc<T = unknown>(
  context: AppContext,
  rpcName: string,
  params: Record<string, unknown> = {},
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const { url, anonKey } = getSupabaseConfig(context)
  if (!url || !anonKey) {
    return { ok: false, status: 503, error: 'Backend Supabase URL/Key not configured.' }
  }
  try {
    const res = await fetch(`${url}/rest/v1/rpc/${rpcName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(10_000),
    })
    const text = await res.text()
    let parsed: unknown = null
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {
      parsed = { message: text }
    }
    if (!res.ok) {
      const errMsg =
        (parsed && typeof parsed === 'object' && 'message' in parsed && typeof (parsed as { message: unknown }).message === 'string'
          ? (parsed as { message: string }).message
          : null) || `Request failed (${res.status})`
      const mappedStatus = errMsg.startsWith('FORBIDDEN')
        ? 403
        : errMsg.startsWith('NOT_FOUND')
          ? 404
          : errMsg.startsWith('RATE_LIMITED')
            ? 429
            : errMsg.startsWith('INVALID_') || errMsg.startsWith('REGISTRATION_DISABLED')
              ? 400
              : res.status
      return { ok: false, status: mappedStatus, error: errMsg }
    }
    return { ok: true, data: parsed as T }
  } catch {
    return { ok: false, status: 502, error: 'Unable to reach queue service.' }
  }
}

async function hashClientIp(context: AppContext): Promise<string> {
  const rawIp =
    context.req.header('cf-connecting-ip') ||
    context.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local-client'
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawIp))
  return Array.from(new Uint8Array(buf))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// ----------------------------------------------------------------------------
// STRIZH QUEUE — AUTHENTICATED STAFF QUEUE & OFFLINE SYNC API
// ----------------------------------------------------------------------------
app.get('/api/queue/:businessId/summary', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  const businessId = context.req.param('businessId')
  const range = context.req.query('range') || 'today'
  const result = await callSupabaseRpc(context, token, 'queue_get_dashboard_summary', {
    p_business_id: businessId,
    p_range: range,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/queue/:businessId/tickets', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  const businessId = context.req.param('businessId')
  let body: Record<string, unknown>
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON request body.' }, 400)
  }

  const result = await callSupabaseRpc(context, token, 'queue_register_ticket', {
    p_business_id: businessId,
    p_customer_name: body.customerName ?? '',
    p_customer_phone: body.customerPhone ?? '',
    p_customer_email: body.customerEmail ?? null,
    p_customer_id: body.customerId ?? null,
    p_service_category_id: body.serviceCategoryId ?? null,
    p_service_station_id: body.serviceStationId ?? null,
    p_priority: Number(body.priority ?? 0),
    p_notes: body.notes ?? null,
    p_source: body.source ?? 'staff',
    p_client_op_id: body.clientOpId ?? null,
    p_device_id: body.deviceId ?? null,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 409 | 500 | 502 | 503)
  return context.json(result.data, 201)
})

app.post('/api/queue/:businessId/call-next', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  const businessId = context.req.param('businessId')
  let body: { serviceStationId?: string | null; serviceCategoryId?: string | null } = {}
  try {
    body = await context.req.json()
  } catch {
    body = {}
  }

  const result = await callSupabaseRpc(context, token, 'queue_call_next', {
    p_business_id: businessId,
    p_service_station_id: body.serviceStationId ?? null,
    p_service_category_id: body.serviceCategoryId ?? null,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/queue/tickets/:ticketId/transition', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  const ticketId = context.req.param('ticketId')
  let body: { action?: string; serviceStationId?: string | null; note?: string | null }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON request body.' }, 400)
  }

  const result = await callSupabaseRpc(context, token, 'queue_transition_ticket', {
    p_ticket_id: ticketId,
    p_action: body.action ?? '',
    p_service_station_id: body.serviceStationId ?? null,
    p_note: body.note ?? null,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 409 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/queue/:businessId/sync', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  const businessId = context.req.param('businessId')

  let body: {
    operations?: Array<{
      opId: string
      deviceId: string
      opType: 'register_ticket' | 'transition_ticket'
      payload: Record<string, unknown>
    }>
  }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON request body.' }, 400)
  }

  const ops = Array.isArray(body.operations) ? body.operations.slice(0, 50) : []
  const results: Array<{ opId: string; ok: boolean; data?: unknown; error?: string }> = []
  const localToServerTicketId = new Map<string, string>()

  for (const op of ops) {
    if (op.opType === 'register_ticket') {
      const p = op.payload
      const res = await callSupabaseRpc<{ ticket?: { id?: string } }>(context, token, 'queue_register_ticket', {
        p_business_id: businessId,
        p_customer_name: p.customerName ?? '',
        p_customer_phone: p.customerPhone ?? '',
        p_customer_email: p.customerEmail ?? null,
        p_customer_id: p.customerId ?? null,
        p_service_category_id: p.serviceCategoryId ?? null,
        p_service_station_id: p.serviceStationId ?? null,
        p_priority: Number(p.priority ?? 0),
        p_notes: p.notes ?? null,
        p_source: 'offline_sync',
        p_client_op_id: op.opId,
        p_device_id: op.deviceId,
      })
      if (res.ok) {
        const localId = typeof p.localTicketId === 'string' ? p.localTicketId : ''
        const serverId = res.data?.ticket?.id
        if (localId && serverId) localToServerTicketId.set(localId, serverId)
        results.push({ opId: op.opId, ok: true, data: res.data })
      } else {
        results.push({ opId: op.opId, ok: false, error: res.error })
      }
    } else if (op.opType === 'transition_ticket') {
      const p = op.payload
      const rawTicketId = String(p.ticketId ?? '')
      const resolvedTicketId = localToServerTicketId.get(rawTicketId) || rawTicketId
      const res = await callSupabaseRpc(context, token, 'queue_transition_ticket', {
        p_ticket_id: resolvedTicketId,
        p_action: String(p.action ?? ''),
        p_service_station_id: p.serviceStationId ?? null,
        p_note: p.note ?? null,
      })
      if (res.ok) results.push({ opId: op.opId, ok: true, data: res.data })
      else results.push({ opId: op.opId, ok: false, error: res.error })
    } else {
      results.push({ opId: op.opId, ok: false, error: 'Unknown operation type.' })
    }
  }

  return context.json({ server_now: new Date().toISOString(), results })
})

app.post('/api/queue/:businessId/display-token/regenerate', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  const businessId = context.req.param('businessId')
  const result = await callSupabaseRpc(context, token, 'queue_regenerate_display_token', {
    p_business_id: businessId,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

// ----------------------------------------------------------------------------
// STRIZH QUEUE — PUBLIC (NO-LOGIN) SELF-REGISTRATION, TRACKING & RADAR BOARD
// ----------------------------------------------------------------------------
app.get('/api/public/q/:slug/info', async (context) => {
  const slug = context.req.param('slug')
  const result = await callPublicSupabaseRpc(context, 'public_get_registration_info', { p_slug: slug })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 404 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/public/q/:slug/register', async (context) => {
  const slug = context.req.param('slug')
  let body: { name?: string; phone?: string; serviceCategoryId?: string | null; notes?: string; consent?: boolean }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON request body.' }, 400)
  }
  const ipHash = await hashClientIp(context)
  const result = await callPublicSupabaseRpc(context, 'public_register_customer', {
    p_slug: slug,
    p_name: body.name ?? '',
    p_phone: body.phone ?? '',
    p_service_category_id: body.serviceCategoryId ?? null,
    p_notes: body.notes ?? null,
    p_consent: Boolean(body.consent),
    p_ip_hash: ipHash,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 404 | 429 | 500 | 502 | 503)
  return context.json(result.data, 201)
})

app.get('/api/public/ticket/:token', async (context) => {
  const ticketToken = context.req.param('token')
  const result = await callPublicSupabaseRpc(context, 'public_get_ticket_status', { p_public_token: ticketToken })
  if (!result.ok) return context.json({ error: result.error }, result.status as 404 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/public/q/:slug/board', async (context) => {
  const slug = context.req.param('slug')
  const displayToken = context.req.query('token') || context.req.header('x-display-token') || ''
  if (!displayToken) {
    return context.json({ error: 'FORBIDDEN: Display access token is required.' }, 403)
  }
  const result = await callPublicSupabaseRpc(context, 'public_get_radar_board', {
    p_slug: slug,
    p_display_token: displayToken,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 403 | 404 | 500 | 502 | 503)
  return context.json(result.data)
})

// ----------------------------------------------------------------------------
// CUSTOMER BILLING & 48-HOUR TEMPORARY ACCESS API
// ----------------------------------------------------------------------------
app.get('/api/billing/:businessId/status', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  const businessId = context.req.param('businessId')
  const result = await callSupabaseRpc(context, token, 'get_business_billing_status', { p_business_id: businessId })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/billing/:businessId/payments', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  const businessId = context.req.param('businessId')

  let body: {
    planCode?: string
    submittedAmountUgx?: number
    paymentMethod?: string
    transactionReference?: string
    evidenceUrl?: string
    notes?: string
  }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON request body.' }, 400)
  }

  const result = await callSupabaseRpc<{ message?: string; eligibility_outcome?: string }>(
    context,
    token,
    'submit_subscription_payment',
    {
      p_business_id: businessId,
      p_plan_code: body.planCode ?? '',
      p_submitted_amount_ugx: Number(body.submittedAmountUgx ?? 0),
      p_payment_method: body.paymentMethod ?? '',
      p_transaction_reference: body.transactionReference ?? '',
      p_evidence_url: body.evidenceUrl ?? null,
      p_notes: body.notes ?? null,
    },
  )

  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 409 | 500 | 502 | 503)
  return context.json(result.data, 201)
})

app.post('/api/billing/:businessId/downgrade-free', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  const businessId = context.req.param('businessId')
  const result = await callSupabaseRpc(context, token, 'downgrade_to_free_plan', { p_business_id: businessId })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/support/tickets', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'UNAUTHORIZED: Missing bearer token.' }, 401)
  let body: { businessId?: string; subject?: string; category?: string; priority?: string; body?: string }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON body.' }, 400)
  }
  const result = await callSupabaseRpc(context, token, 'create_support_ticket', {
    p_business_id: body.businessId,
    p_subject: body.subject ?? '',
    p_category: body.category ?? 'General',
    p_priority: body.priority ?? 'normal',
    p_body: body.body ?? '',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 500 | 502 | 503)
  return context.json(result.data, 201)
})

// ----------------------------------------------------------------------------
// SUPERADMIN PROTECTED API ROUTES (Backend Role Enforcement on Every Route!)
// ----------------------------------------------------------------------------
app.get('/api/superadmin/me', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ authorized: false, error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc<{ authorized: boolean; reason?: string; admin?: unknown }>(
    context,
    token,
    'admin_verify_session',
  )
  if (!result.ok) return context.json({ authorized: false, error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  if (!result.data.authorized) return context.json(result.data, 403)
  return context.json(result.data)
})

app.get('/api/superadmin/overview', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const days = Number(context.req.query('days') || 30)
  const result = await callSupabaseRpc(context, token, 'admin_get_overview', { p_days: Number.isFinite(days) ? days : 30 })
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/superadmin/businesses', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc(context, token, 'admin_list_businesses', {
    p_search: context.req.query('search') || '',
    p_status: context.req.query('status') || 'all',
    p_plan: context.req.query('plan') || 'all',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/superadmin/businesses/:id', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc(context, token, 'admin_get_business_detail', {
    p_business_id: context.req.param('id'),
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 404 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/superadmin/businesses/:id/status', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  let body: { status?: string; reason?: string }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON body.' }, 400)
  }
  const result = await callSupabaseRpc(context, token, 'admin_set_business_status', {
    p_business_id: context.req.param('id'),
    p_status: body.status ?? '',
    p_reason: body.reason ?? '',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/superadmin/users', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc(context, token, 'admin_list_users', {
    p_search: context.req.query('search') || '',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/superadmin/payments', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc(context, token, 'admin_list_payments', {
    p_status: context.req.query('status') || 'all',
    p_search: context.req.query('search') || '',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/superadmin/payments/:id/approve', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  let body: { note?: string; notifyEmail?: string } = {}
  try {
    body = await context.req.json()
  } catch {
    body = {}
  }
  const result = await callSupabaseRpc<{ plan_code?: string; subscription_expires_at?: string }>(
    context,
    token,
    'admin_approve_subscription_payment',
    { p_payment_id: context.req.param('id'), p_admin_note: body.note ?? null },
  )
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 409 | 500 | 502 | 503)

  if (body.notifyEmail) {
    await sendOptionalBrevoEmail(
      context,
      body.notifyEmail,
      'STRIZH Orders — Subscription Payment Approved',
      `Your subscription payment has been verified and approved. Your full paid subscription period started now and runs until ${result.data.subscription_expires_at ?? ''}.`,
    )
  }
  return context.json(result.data)
})

app.post('/api/superadmin/payments/:id/reject', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  let body: { reason?: string; notifyEmail?: string }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON body.' }, 400)
  }
  const result = await callSupabaseRpc(context, token, 'admin_reject_subscription_payment', {
    p_payment_id: context.req.param('id'),
    p_reason: body.reason ?? '',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 409 | 500 | 502 | 503)

  if (body.notifyEmail && body.reason) {
    await sendOptionalBrevoEmail(
      context,
      body.notifyEmail,
      'STRIZH Orders — Subscription Payment Rejected',
      `Your subscription payment could not be verified and any active temporary paid access has been revoked. Reason: ${body.reason}`,
    )
  }
  return context.json(result.data)
})

app.post('/api/superadmin/payments/:id/request-info', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  let body: { note?: string }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON body.' }, 400)
  }
  const result = await callSupabaseRpc(context, token, 'admin_request_payment_info', {
    p_payment_id: context.req.param('id'),
    p_note: body.note ?? '',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/superadmin/temp-grants', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc(context, token, 'admin_list_temp_grants', {
    p_status: context.req.query('status') || 'all',
    p_search: context.req.query('search') || '',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/superadmin/temp-grants/:id/revoke', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  let body: { reason?: string }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON body.' }, 400)
  }
  const result = await callSupabaseRpc(context, token, 'admin_revoke_temporary_grant', {
    p_grant_id: context.req.param('id'),
    p_reason: body.reason ?? '',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 409 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/superadmin/plans', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc(context, token, 'admin_list_plans_and_subscriptions')
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/superadmin/plans', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  let body: Record<string, unknown>
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON body.' }, 400)
  }
  const result = await callSupabaseRpc(context, token, 'admin_upsert_plan', {
    p_code: body.code,
    p_name: body.name,
    p_short_name: body.short_name,
    p_tagline: body.tagline ?? '',
    p_price_ugx: Number(body.price_ugx ?? 0),
    p_billing_duration_days: Number(body.billing_duration_days ?? 30),
    p_max_products: body.max_products === '' || body.max_products === null ? null : Number(body.max_products),
    p_max_customers: body.max_customers === '' || body.max_customers === null ? null : Number(body.max_customers),
    p_max_monthly_orders: body.max_monthly_orders === '' || body.max_monthly_orders === null ? null : Number(body.max_monthly_orders),
    p_max_team_members: Number(body.max_team_members ?? 1),
    p_can_export: Boolean(body.can_export),
    p_has_advanced_reports: Boolean(body.has_advanced_reports),
    p_has_staff_roles: Boolean(body.has_staff_roles),
    p_has_audit_logs: Boolean(body.has_audit_logs),
    p_has_priority_support: Boolean(body.has_priority_support),
    p_features: Array.isArray(body.features) ? body.features : [],
    p_is_active: body.is_active !== false,
    p_apply_to_existing: Boolean(body.apply_to_existing),
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/superadmin/revenue', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc(context, token, 'admin_get_revenue_report', {
    p_from: context.req.query('from') || null,
    p_to: context.req.query('to') || null,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/superadmin/revenue.csv', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc<{ payments: Array<Record<string, unknown>> }>(
    context,
    token,
    'admin_list_payments',
    { p_status: context.req.query('status') || 'all', p_search: '' },
  )
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)

  const csv = buildCsv(
    ['Payment ID', 'Business', 'Owner', 'Plan', 'Expected (UGX)', 'Submitted (UGX)', 'Method', 'Reference', 'Status', 'Submitted At', 'Verified At'],
    (result.data.payments || []).map((p) => [
      p.id, p.business_name, p.business_owner, p.plan_name,
      p.expected_amount_ugx, p.submitted_amount_ugx, p.payment_method,
      p.reference, p.verification_status, p.submitted_at, p.verified_at,
    ]),
  )
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="strizh-subscription-payments.csv"',
    },
  })
})

app.get('/api/superadmin/audit-logs', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const limit = Number(context.req.query('limit') || 100)
  const result = await callSupabaseRpc(context, token, 'admin_list_audit_logs', {
    p_action: context.req.query('action') || 'all',
    p_limit: Number.isFinite(limit) ? limit : 100,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.get('/api/superadmin/support', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  const result = await callSupabaseRpc(context, token, 'admin_list_support_tickets', {
    p_status: context.req.query('status') || 'all',
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

app.post('/api/superadmin/support/:id/reply', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  let body: { body?: string; isInternal?: boolean; status?: string }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON body.' }, 400)
  }
  const result = await callSupabaseRpc(context, token, 'admin_reply_support_ticket', {
    p_ticket_id: context.req.param('id'),
    p_body: body.body ?? '',
    p_is_internal: Boolean(body.isInternal),
    p_status: body.status ?? null,
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 404 | 500 | 502 | 503)
  return context.json(result.data)
})

app.put('/api/superadmin/settings', async (context) => {
  const token = extractBearerToken(context)
  if (!token) return context.json({ error: 'Authentication required.' }, 401)
  let body: Record<string, unknown>
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON body.' }, 400)
  }
  const result = await callSupabaseRpc(context, token, 'admin_update_platform_settings', {
    p_platform_name: body.platform_name,
    p_support_email: body.support_email,
    p_default_currency: body.default_currency,
    p_default_timezone: body.default_timezone,
    p_temp_access_duration_hours: Number(body.temp_access_duration_hours ?? 48),
    p_temp_access_monthly_limit: Number(body.temp_access_monthly_limit ?? 5),
    p_grace_period_days: Number(body.grace_period_days ?? 3),
    p_payment_instructions: body.payment_instructions,
    p_notify_on_payment_submit: Boolean(body.notify_on_payment_submit),
    p_notify_on_temp_expiry: Boolean(body.notify_on_temp_expiry),
    p_maintenance_mode: Boolean(body.maintenance_mode),
  })
  if (!result.ok) return context.json({ error: result.error }, result.status as 400 | 401 | 403 | 500 | 502 | 503)
  return context.json(result.data)
})

// ----------------------------------------------------------------------------
// EXISTING AUTH HOOKS, YOOLA SMS REMINDERS & CLOUDFLARE R2 UPLOADS
// ----------------------------------------------------------------------------
app.post('/api/auth/hooks/send-sms', async (context) => {
  const { SEND_SMS_HOOK_SECRET, YOOLO_API_KEY, YOOLO_SENDER = 'YoolaSMS' } = context.env
  if (!SEND_SMS_HOOK_SECRET || !YOOLO_API_KEY) {
    return context.json({ error: 'SMS hook is not configured.' }, 503)
  }

  const payload = await context.req.text()
  if (payload.length > 20_000) return context.json({ error: 'Payload too large.' }, 413)

  let event: SmsHookEvent
  try {
    const secret = SEND_SMS_HOOK_SECRET.replace(/^v1,whsec_/, '')
    event = new Webhook(secret).verify(payload, Object.fromEntries(context.req.raw.headers.entries())) as SmsHookEvent
  } catch {
    return context.json({ error: 'Invalid hook signature.' }, 401)
  }

  const phone = event.user?.phone
  const otp = event.sms?.otp
  if (!phone || !otp) return context.json({ error: 'Missing phone number or OTP.' }, 400)

  try {
    const response = await fetch('https://yoolasms.com/api/v1/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: YOOLO_API_KEY,
        phone,
        sender: YOOLO_SENDER,
        message: `Your Strizh Orders verification code is ${otp}. Do not share this code.`,
      }),
      signal: AbortSignal.timeout(8_000),
    })
    const result = await response.json() as { status?: string; successful?: number }
    if (!response.ok || result.status !== 'success' || (result.successful ?? 0) < 1) {
      return context.json({ error: 'SMS provider could not send the verification code.' }, 502)
    }
    return context.json({})
  } catch {
    return context.json({ error: 'SMS provider request failed.' }, 502)
  }
})

app.post('/api/auth/hooks/send-email', async (context) => {
  const {
    SEND_EMAIL_HOOK_SECRET,
    BREVO_API_KEY,
    BREVO_SENDER_EMAIL,
    BREVO_SMTP_LOGIN,
    BREVO_SENDER_NAME = 'Strizh Orders',
  } = context.env
  const senderEmail = BREVO_SENDER_EMAIL || BREVO_SMTP_LOGIN
  if (!SEND_EMAIL_HOOK_SECRET || !BREVO_API_KEY || !senderEmail) {
    return context.json({ error: 'Email hook is not configured.' }, 503)
  }

  const payload = await context.req.text()
  if (payload.length > 20_000) return context.json({ error: 'Payload too large.' }, 413)

  let event: EmailHookEvent
  try {
    const secret = SEND_EMAIL_HOOK_SECRET.replace(/^v1,whsec_/, '')
    event = new Webhook(secret).verify(payload, Object.fromEntries(context.req.raw.headers.entries())) as EmailHookEvent
  } catch {
    return context.json({ error: 'Invalid hook signature.' }, 401)
  }

  const recipient = event.user?.email
  const token = event.email_data?.token ?? event.email_data?.token_new
  if (!recipient || !token) return context.json({ error: 'Missing email address or verification code.' }, 400)

  const action = event.email_data.email_action_type
  const subjects: Record<string, string> = {
    signup: 'Verify your Strizh Orders account',
    recovery: 'Reset your Strizh Orders password',
    magiclink: 'Your Strizh Orders sign-in code',
    invite: 'You are invited to Strizh Orders',
    email_change: 'Confirm your Strizh Orders email',
    reauthentication: 'Confirm your Strizh Orders sign-in',
  }
  const subject = subjects[action ?? ''] ?? 'Your Strizh Orders verification code'
  const escapedToken = token.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character)
  const textContent = `${subject}\n\nYour verification code is ${token}. If you did not request this, you can ignore this email.`

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': BREVO_API_KEY },
      body: JSON.stringify({
        sender: { name: BREVO_SENDER_NAME, email: senderEmail },
        to: [{ email: recipient }],
        subject,
        textContent,
        htmlContent: `<main style="font-family:Arial,sans-serif;color:#07183d;max-width:520px;margin:auto;padding:32px"><h1 style="font-size:24px">${subject}</h1><p>Use this one-time code to continue:</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px">${escapedToken}</p><p>If you did not request this, you can ignore this email.</p></main>`,
      }),
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) return context.json({ error: 'Email provider could not send the verification email.' }, 502)
    return context.json({})
  } catch {
    return context.json({ error: 'Email provider request failed.' }, 502)
  }
})

app.post('/api/reminders/send-sms', async (context) => {
  const { YOOLO_API_KEY, YOOLO_SENDER = 'YoolaSMS' } = context.env
  if (!YOOLO_API_KEY) {
    return context.json({ error: 'Yoola SMS API key is not configured.' }, 503)
  }

  let body: { phone?: string; message?: string }
  try {
    body = await context.req.json()
  } catch {
    return context.json({ error: 'Invalid JSON request body.' }, 400)
  }

  const phone = body.phone?.trim()
  const message = body.message?.trim()
  if (!phone || !message) {
    return context.json({ error: 'Both phone and message are required.' }, 400)
  }

  try {
    const response = await fetch('https://yoolasms.com/api/v1/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: YOOLO_API_KEY,
        phone,
        sender: YOOLO_SENDER,
        message: message.slice(0, 320),
      }),
      signal: AbortSignal.timeout(8_000),
    })
    const result = await response.json() as { status?: string; successful?: number }
    if (!response.ok || result.status !== 'success') {
      return context.json({ error: 'Yoola SMS could not send the reminder.' }, 502)
    }
    return context.json({ ok: true })
  } catch {
    return context.json({ error: 'Failed to reach Yoola SMS provider.' }, 502)
  }
})

app.post('/api/uploads/image', async (context) => {
  const bucket = context.env.MEDIA_BUCKET
  if (!bucket) {
    return context.json(
      { error: 'Cloudflare R2 bucket is not configured yet. Provide R2 credentials & bucket binding to enable image uploads.' },
      503,
    )
  }

  // Require authenticated Supabase user before accepting uploads to R2
  const token = extractBearerToken(context)
  if (!token) {
    return context.json({ error: 'UNAUTHORIZED: Sign in to upload images.' }, 401)
  }
  const { url: sbUrl, anonKey } = getSupabaseConfig(context)
  if (sbUrl && anonKey) {
    try {
      const userCheck = await fetch(`${sbUrl}/auth/v1/user`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(6_000),
      })
      if (!userCheck.ok) {
        return context.json({ error: 'UNAUTHORIZED: Invalid or expired session.' }, 401)
      }
    } catch {
      return context.json({ error: 'Unable to verify session for image upload.' }, 502)
    }
  }

  const formData = await context.req.formData()
  const file = formData.get('file')
  if (!(file instanceof File)) {
    return context.json({ error: 'Missing image file in form payload.' }, 400)
  }
  if (!file.type.startsWith('image/')) {
    return context.json({ error: 'Only image files (PNG, JPEG, WebP) are allowed.' }, 400)
  }
  if (file.size > 5 * 1024 * 1024) {
    return context.json({ error: 'Image must be 5 MB or smaller.' }, 413)
  }

  const ext = file.type.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg'
  const key = `uploads/${crypto.randomUUID()}.${ext}`
  await bucket.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } })

  const base = context.env.R2_PUBLIC_BASE_URL?.replace(/\/$/, '')
  const url = base ? `${base}/${key}` : `/api/media/${key}`
  return context.json({ key, url })
})

app.get('/api/media/*', async (context) => {
  const bucket = context.env.MEDIA_BUCKET
  if (!bucket) return context.json({ error: 'R2 bucket is not configured.' }, 503)
  const key = context.req.path.replace(/^\/api\/media\//, '')
  const object = await bucket.get(key)
  if (!object) return context.json({ error: 'Image not found.' }, 404)
  return new Response(object.body, {
    headers: {
      'Content-Type': object.httpMetadata?.contentType || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
})

app.notFound((context) => context.json({ error: 'Not found' }, 404))

export default app
