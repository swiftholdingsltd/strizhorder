import { Hono } from 'hono'
import { Webhook } from 'standardwebhooks'

type WorkerBindings = {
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
  SUPABASE_URL?: string
  SUPABASE_PUBLISHABLE_KEY?: string
}

type SmsHookEvent = {
  user: { phone?: string }
  sms: { otp?: string }
}

type EmailHookEvent = {
  user: { email?: string; new_email?: string }
  email_data: {
    email_action_type?: string
    token?: string
    token_new?: string
    token_hash?: string
    token_hash_new?: string
    redirect_to?: string
    site_url?: string
  }
}

const app = new Hono<{ Bindings: WorkerBindings }>()

app.get('/api/health', (context) =>
  context.json({ status: 'ok', service: 'likycoder-hub-auth-api', server_now: new Date().toISOString() }),
)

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
        message: `Your likyCoder Personal Hub verification code is ${otp}. Do not share this code.`,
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
    BREVO_SENDER_NAME = 'likyCoder Personal Hub',
    SUPABASE_URL = 'https://ijtxnhrstcezrbsqqaor.supabase.co',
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
  const tokenHash = event.email_data?.token_hash ?? event.email_data?.token_hash_new
  if (!recipient || (!token && !tokenHash)) {
    return context.json({ error: 'Missing email address or verification token.' }, 400)
  }

  const action = event.email_data.email_action_type ?? 'signup'
  const subjects: Record<string, string> = {
    signup: 'Verify your likyCoder Personal Hub account',
    recovery: 'Reset your likyCoder Personal Hub password',
    magiclink: 'Your likyCoder Personal Hub sign-in code',
    invite: 'You are invited to likyCoder Personal Hub',
    email_change: 'Confirm your likyCoder Personal Hub email',
    reauthentication: 'Confirm your likyCoder Personal Hub sign-in',
  }
  const subject = subjects[action] ?? 'Your likyCoder Personal Hub verification code'
  const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch)

  const supabaseBase = SUPABASE_URL.trim().replace(/\/$/, '')
  const redirectTarget = event.email_data.redirect_to || event.email_data.site_url || ''
  const verifyLink = tokenHash
    ? `${supabaseBase}/auth/v1/verify?token=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(action)}${redirectTarget ? `&redirect_to=${encodeURIComponent(redirectTarget)}` : ''}`
    : ''

  const ctaLabel = action === 'recovery' ? 'Reset Password' : 'Verify Email Address'
  const textParts = [subject, '']
  if (token) textParts.push(`Your 6-digit verification code is: ${token}`)
  if (verifyLink) textParts.push(`${ctaLabel}: ${verifyLink}`)
  textParts.push('', 'If you did not request this, you can safely ignore this email.')

  const htmlContent = `
    <div style="font-family:Inter,Arial,sans-serif;background:#f2f8ff;padding:32px 16px;color:#0a1936">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:18px;padding:32px;border:1px solid #dbe9fb">
        <p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:.06em;color:#0b75ff;text-transform:uppercase">likyCoder Personal Hub</p>
        <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:#0a1936">${escapeHtml(subject)}</h1>
        ${token ? `<p style="margin:0 0 10px;color:#475a78;font-size:15px">Use this one-time verification code:</p><p style="margin:0 0 20px;font-size:32px;font-weight:800;letter-spacing:8px;color:#0b75ff">${escapeHtml(token)}</p>` : ''}
        ${verifyLink ? `<p style="margin:0 0 20px"><a href="${escapeHtml(verifyLink)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#0b75ff;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px">${ctaLabel}</a></p>` : ''}
        <p style="margin:0;color:#6c7e99;font-size:13px">If you did not request this email, you can safely ignore it.</p>
      </div>
    </div>`

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': BREVO_API_KEY },
      body: JSON.stringify({
        sender: { name: BREVO_SENDER_NAME, email: senderEmail },
        to: [{ email: recipient }],
        subject,
        textContent: textParts.join('\n'),
        htmlContent,
      }),
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) return context.json({ error: 'Email provider could not send the verification email.' }, 502)
    return context.json({})
  } catch {
    return context.json({ error: 'Email provider request failed.' }, 502)
  }
})

app.notFound((context) => context.json({ error: 'Not found' }, 404))

export default app
