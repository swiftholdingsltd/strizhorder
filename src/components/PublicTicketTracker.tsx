import { useEffect, useState } from 'react'
import { StrizhLogoMark } from './Icons'

type PublicTicketInfo = {
  business_name: string
  business_logo: string | null
  ticket_number: string
  service_name: string
  station_name: string | null
  status: string
  people_ahead: number
  created_at: string
  called_at: string | null
  served_at: string | null
  completed_at: string | null
  server_now: string
}

const STATUS_META: Record<string, { label: string; tone: string; hint: string }> = {
  waiting: { label: 'Waiting', tone: 'status-badge--pending', hint: 'Please remain nearby. This screen updates automatically.' },
  called: { label: 'Your Turn — Proceed Now!', tone: 'status-badge--delivered', hint: 'You have been called! Please head to your assigned station.' },
  being_served: { label: 'Being Served', tone: 'status-badge--processing', hint: 'Your service is currently in progress.' },
  completed: { label: 'Completed', tone: 'status-badge--delivered', hint: 'Thank you for visiting! Your service is complete.' },
  skipped: { label: 'Skipped', tone: 'status-badge--cancelled', hint: 'You were skipped. Please speak to the front desk to be recalled.' },
  no_show: { label: 'Missed Turn', tone: 'status-badge--cancelled', hint: 'Please check in at reception if you still need service.' },
  cancelled: { label: 'Cancelled', tone: 'status-badge--cancelled', hint: 'This queue ticket has been cancelled.' },
}

export function PublicTicketTracker({ token }: { token: string }) {
  const [ticket, setTicket] = useState<PublicTicketInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function fetchTicket() {
    try {
      const res = await fetch(`/api/public/ticket/${encodeURIComponent(token)}`)
      const data = await res.json() as PublicTicketInfo & { error?: string }
      if (!res.ok) throw new Error(data.error || 'Ticket not found.')
      setTicket(data)
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load ticket status.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTicket()
    const timer = window.setInterval(fetchTicket, 6000)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const meta = ticket ? (STATUS_META[ticket.status] ?? { label: ticket.status, tone: 'status-badge--pending', hint: '' }) : null

  return (
    <main className="sq-public-shell">
      <div className="sq-public-card">
        <header className="sq-public-brand">
          {ticket?.business_logo ? (
            <img src={ticket.business_logo} alt={ticket.business_name} className="sq-public-logo-img" />
          ) : (
            <StrizhLogoMark className="sq-public-logo" />
          )}
          <div>
            <span className="sq-public-badge">LIVE TICKET TRACKER</span>
            <h1>{ticket?.business_name || 'STRIZH Queue'}</h1>
          </div>
        </header>

        {loading && <p className="sq-public-state">Checking your ticket status…</p>}

        {!loading && error && (
          <div className="billing-alert billing-alert--danger" role="alert">
            <strong>Ticket Not Found</strong>
            <p>{error}</p>
          </div>
        )}

        {!loading && ticket && meta && (
          <div className="sq-ticket-issued">
            <span className={`status-badge ${meta.tone}`}>{meta.label}</span>
            <div className="sq-big-ticket-number">{ticket.ticket_number}</div>
            <p className="sq-public-hint">{meta.hint}</p>

            <div className="sq-ticket-summary-grid">
              <div><span>Service</span><strong>{ticket.service_name}</strong></div>
              <div><span>Station</span><strong>{ticket.station_name || 'Assigned at call'}</strong></div>
              <div>
                <span>{ticket.status === 'waiting' ? 'People Ahead' : 'Ticket Status'}</span>
                <strong>{ticket.status === 'waiting' ? ticket.people_ahead : meta.label}</strong>
              </div>
            </div>

            <button type="button" className="dash-outline-btn full-width-btn" onClick={fetchTicket}>
              Refresh Now
            </button>
          </div>
        )}

        <footer className="sq-public-footer">
          Private tracking link • Only your ticket is shown • <strong>STRIZH Queue</strong>
        </footer>
      </div>
    </main>
  )
}
