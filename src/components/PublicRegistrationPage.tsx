import { useEffect, useState, type FormEvent } from 'react'
import { StrizhLogoMark } from './Icons'

type PublicRegInfo = {
  business_name: string
  logo_url: string | null
  category: string
  city: string
  public_slug: string
  public_registration_enabled: boolean
  currently_waiting: number
  services: Array<{ id: string; name: string; avg_duration_minutes: number; description: string | null }>
}

type RegisteredTicketResult = {
  business_name: string
  ticket_number: string
  public_token: string
  service_name: string
  status: string
  queue_position: number
  created_at: string
}

export function PublicRegistrationPage({ slug }: { slug: string }) {
  const [info, setInfo] = useState<PublicRegInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [notes, setNotes] = useState('')
  const [consent, setConsent] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [ticket, setTicket] = useState<RegisteredTicketResult | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(`/api/public/q/${encodeURIComponent(slug)}/info`)
        const data = await res.json() as PublicRegInfo & { error?: string }
        if (!res.ok) throw new Error(data.error || 'Business queue not found.')
        if (!active) return
        setInfo(data)
        if (data.services.length > 0) setServiceId(data.services[0].id)
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load queue registration.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [slug])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setSubmitError('')
    try {
      const res = await fetch(`/api/public/q/${encodeURIComponent(slug)}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          serviceCategoryId: serviceId || null,
          notes: notes.trim() || undefined,
          consent,
        }),
      })
      const data = await res.json() as RegisteredTicketResult & { error?: string }
      if (!res.ok) throw new Error(data.error || 'Could not register for the queue.')
      setTicket(data)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Registration failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const trackingUrl = ticket ? `${window.location.origin}/q/ticket/${ticket.public_token}` : ''

  return (
    <main className="sq-public-shell">
      <div className="sq-public-card">
        <header className="sq-public-brand">
          {info?.logo_url ? (
            <img src={info.logo_url} alt={info.business_name} className="sq-public-logo-img" />
          ) : (
            <StrizhLogoMark className="sq-public-logo" />
          )}
          <div>
            <span className="sq-public-badge">STRIZH QUEUE • SELF CHECK-IN</span>
            <h1>{info?.business_name || 'Join the Queue'}</h1>
            {info && (
              <p>{info.category} • {info.city} • {info.currently_waiting} currently waiting</p>
            )}
          </div>
        </header>

        {loading && <p className="sq-public-state">Loading queue details…</p>}

        {!loading && error && (
          <div className="billing-alert billing-alert--danger" role="alert">
            <strong>Queue Unavailable</strong>
            <p>{error}</p>
          </div>
        )}

        {!loading && info && !info.public_registration_enabled && (
          <div className="billing-alert billing-alert--warning" role="status">
            <strong>Self-Registration Paused</strong>
            <p>Online queue check-in is currently turned off by {info.business_name}. Please register at the reception desk.</p>
          </div>
        )}

        {!loading && info && info.public_registration_enabled && ticket && (
          <div className="sq-ticket-issued">
            <span className="status-badge status-badge--delivered">You&apos;re in the Queue!</span>
            <div className="sq-big-ticket-number">{ticket.ticket_number}</div>
            <div className="sq-ticket-summary-grid">
              <div><span>Service</span><strong>{ticket.service_name}</strong></div>
              <div><span>Status</span><strong style={{ textTransform: 'capitalize' }}>{ticket.status}</strong></div>
              <div><span>Queue Position</span><strong>#{ticket.queue_position}</strong></div>
            </div>
            <p className="sq-public-hint">
              Keep this ticket number ready. Watch the screen or open your private live tracker below to follow your turn.
            </p>
            <div className="sq-public-actions">
              <a className="dash-blue-btn full-width-btn" href={`/q/ticket/${ticket.public_token}`}>
                Track My Ticket Live →
              </a>
              <button
                type="button"
                className="dash-outline-btn full-width-btn"
                onClick={() => {
                  navigator.clipboard?.writeText(trackingUrl)
                  setCopied(true)
                  window.setTimeout(() => setCopied(false), 2500)
                }}
              >
                {copied ? 'Tracking Link Copied ✓' : 'Copy Ticket Tracking Link'}
              </button>
            </div>
          </div>
        )}

        {!loading && info && info.public_registration_enabled && !ticket && (
          <form className="form-section-card" onSubmit={handleSubmit}>
            <div className="dash-field">
              <label htmlFor="pub-name">Your Full Name *</label>
              <input
                id="pub-name"
                type="text"
                required
                minLength={2}
                placeholder="e.g. Jane Mwangi"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="dash-field">
              <label htmlFor="pub-phone">Phone Number *</label>
              <input
                id="pub-phone"
                type="tel"
                required
                minLength={7}
                placeholder="+256 700 123456"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="dash-field">
              <label htmlFor="pub-service">Service Requested *</label>
              <select id="pub-service" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                {info.services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (~{s.avg_duration_minutes} min)
                  </option>
                ))}
              </select>
            </div>

            <div className="dash-field">
              <label htmlFor="pub-notes">Notes (Optional)</label>
              <input
                id="pub-notes"
                type="text"
                placeholder="Any short preference or note..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <label className="toggle-pill">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>I agree to share my name &amp; phone with {info.business_name} for queue service.</span>
            </label>

            {submitError && (
              <p className="auth-notice" style={{ color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2' }}>
                {submitError}
              </p>
            )}

            <button type="submit" className="dash-blue-btn full-width-btn" disabled={submitting}>
              {submitting ? 'Generating Ticket…' : 'Get My Queue Ticket'}
            </button>
          </form>
        )}

        <footer className="sq-public-footer">
          Powered by <strong>STRIZH Queue</strong> • Simple Queue Management
        </footer>
      </div>
    </main>
  )
}
