import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StrizhLogoMark } from './Icons'
import type { QueueTicketRecord } from '../lib/offlineQueue'

type RadarTicket = {
  ticket_number: string
  service_name: string
  station_name: string
  staff_name?: string | null
  status: string
  updated_at?: string
  called_at?: string | null
  priority?: number
}

type RadarBoardPayload = {
  business_name: string
  logo_url: string | null
  theme: 'light' | 'dark' | 'navy'
  show_stations: boolean
  show_staff?: boolean
  sound_enabled: boolean
  announcement: string
  serving: RadarTicket[]
  recently_called: RadarTicket[]
  upcoming: RadarTicket[]
  station_names?: string[]
  service_names?: string[]
  summary: { waiting_count: number; serving_count: number; completed_today: number }
  server_now: string
}

function playCallChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(587.33, ctx.currentTime)
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.16)
    gain.gain.setValueAtTime(0.14, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.onended = () => { void ctx.close() }
    osc.stop(ctx.currentTime + 0.58)
  } catch {
    // Browser autoplay policy may require user interaction first.
  }
}

function formatClock(date: Date) {
  return new Intl.DateTimeFormat('en-UG', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(date)
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat('en-UG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

function formatCalledTime(value?: string | null) {
  if (!value) return 'Recently'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Recently' : new Intl.DateTimeFormat('en-UG', { hour: '2-digit', minute: '2-digit', hour12: true }).format(date)
}

export function PublicRadarBoard({ slug, displayToken }: { slug: string; displayToken: string }) {
  const [board, setBoard] = useState<RadarBoardPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isOnline, setIsOnline] = useState(typeof navigator === 'undefined' || navigator.onLine)
  const [soundOn, setSoundOn] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [clockNow, setClockNow] = useState(() => new Date())
  const [stationFilter, setStationFilter] = useState('all')
  const [serviceFilter, setServiceFilter] = useState('all')
  const seenCallsRef = useRef(new Set<string>())
  const callsInitializedRef = useRef(false)
  const inFlightRef = useRef(false)
  const soundOnRef = useRef(false)

  const fetchBoard = useCallback(async () => {
    if (!displayToken || inFlightRef.current) {
      if (!displayToken) {
        setError('Display access token is required. Open the Radar Board link from your STRIZH Queue Dashboard.')
        setLoading(false)
      }
      return
    }
    inFlightRef.current = true
    let receivedResponse = false
    try {
      const res = await fetch(`/api/public/q/${encodeURIComponent(slug)}/board?token=${encodeURIComponent(displayToken)}`, {
        cache: 'no-store',
      })
      receivedResponse = true
      setIsOnline(true)
      const data = await res.json() as RadarBoardPayload & { error?: string }
      if (!res.ok) throw new Error(data.error || 'Unable to load Radar Board.')

      const recent = Array.isArray(data.recently_called) ? data.recently_called : []
      const newCalls = recent.filter((ticket) => {
        const key = `${ticket.ticket_number}:${ticket.called_at || ''}`
        if (seenCallsRef.current.has(key)) return false
        seenCallsRef.current.add(key)
        return true
      })
      if (!callsInitializedRef.current) {
        callsInitializedRef.current = true
      } else if (newCalls.length > 0 && soundOnRef.current && data.sound_enabled) {
        playCallChime()
      }
      if (seenCallsRef.current.size > 64) {
        seenCallsRef.current = new Set([...seenCallsRef.current].slice(-32))
      }

      setBoard(data)
      setError('')
      setIsOnline(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Radar Board.')
      setIsOnline(receivedResponse)
    } finally {
      inFlightRef.current = false
      setLoading(false)
    }
  }, [displayToken, slug])

  useEffect(() => {
    void fetchBoard()
    const poll = window.setInterval(() => void fetchBoard(), 3000)
    const clock = window.setInterval(() => setClockNow(new Date()), 1000)
    const handleOnline = () => {
      setIsOnline(true)
      void fetchBoard()
    }
    const handleOffline = () => setIsOnline(false)
    const handleFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement))
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    document.addEventListener('fullscreenchange', handleFullscreen)

    // Keep same-device offline queue updates visible without exposing them through a public database policy.
    let bc: BroadcastChannel | null = null
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('strizh-queue-local')
      bc.onmessage = (event) => {
        const msg = event.data as { type?: string; slug?: string; tickets?: QueueTicketRecord[] }
        if (msg?.type !== 'local_tickets_updated' || msg.slug !== slug || !Array.isArray(msg.tickets)) return
        setBoard((prev) => {
          if (!prev) return prev
          const serving = msg.tickets!
            .filter((ticket) => ticket.status === 'being_served')
            .map((ticket) => ({ ticket_number: ticket.ticket_number, service_name: ticket.service_name, station_name: ticket.station_name || 'Service Desk', status: ticket.status, updated_at: ticket.updated_at }))
          const called = msg.tickets!
            .filter((ticket) => ticket.status === 'called')
            .sort((a, b) => (b.called_at || b.updated_at).localeCompare(a.called_at || a.updated_at))
            .slice(0, 6)
            .map((ticket) => ({ ticket_number: ticket.ticket_number, service_name: ticket.service_name, station_name: ticket.station_name || 'Service Desk', status: ticket.status, called_at: ticket.called_at || ticket.updated_at }))
          const upcoming = msg.tickets!
            .filter((ticket) => ticket.status === 'waiting')
            .sort((a, b) => b.priority - a.priority || a.created_at.localeCompare(b.created_at))
            .slice(0, 3)
            .map((ticket) => ({ ticket_number: ticket.ticket_number, service_name: ticket.service_name, station_name: ticket.station_name || 'Service Desk', status: ticket.status, priority: ticket.priority }))
          return {
            ...prev,
            serving,
            recently_called: called,
            upcoming,
            summary: {
              waiting_count: msg.tickets!.filter((ticket) => ticket.status === 'waiting').length,
              serving_count: serving.length,
              completed_today: msg.tickets!.filter((ticket) => ticket.status === 'completed').length,
            },
          }
        })
      }
    }

    return () => {
      window.clearInterval(poll)
      window.clearInterval(clock)
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      document.removeEventListener('fullscreenchange', handleFullscreen)
      bc?.close()
    }
  }, [fetchBoard, slug])

  useEffect(() => {
    soundOnRef.current = soundOn
  }, [soundOn])

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined)
    } else {
      void document.exitFullscreen?.().catch(() => undefined)
    }
  }

  const stations = useMemo(() => [...new Set([
    ...(board?.station_names ?? []),
    ...(board?.serving ?? []).map((ticket) => ticket.station_name),
    ...(board?.recently_called ?? []).map((ticket) => ticket.station_name),
    ...(board?.upcoming ?? []).map((ticket) => ticket.station_name),
  ].filter(Boolean))].sort((a, b) => a.localeCompare(b)), [board])
  const services = useMemo(() => [...new Set([
    ...(board?.service_names ?? []),
    ...(board?.serving ?? []).map((ticket) => ticket.service_name),
    ...(board?.recently_called ?? []).map((ticket) => ticket.service_name),
    ...(board?.upcoming ?? []).map((ticket) => ticket.service_name),
  ].filter(Boolean))].sort((a, b) => a.localeCompare(b)), [board])
  const matchesFilters = (ticket: RadarTicket) =>
    (stationFilter === 'all' || ticket.station_name === stationFilter) &&
    (serviceFilter === 'all' || ticket.service_name === serviceFilter)
  const serving = (board?.serving ?? []).filter(matchesFilters)
  const called = (board?.recently_called ?? []).filter(matchesFilters)
  const upcoming = (board?.upcoming ?? []).filter(matchesFilters).slice(0, 3)
  const recentActivity = [...serving, ...called]
    .filter((ticket, index, all) => all.findIndex((candidate) => candidate.ticket_number === ticket.ticket_number) === index)
    .sort((a, b) => new Date(b.called_at || b.updated_at || 0).getTime() - new Date(a.called_at || a.updated_at || 0).getTime())
    .slice(0, 4)
  const primaryActive = serving[0] || called[0] || null
  const themeClass = board?.theme ? `radar-board--${board.theme}` : 'radar-board--navy'

  return (
    <main className={`radar-board ${themeClass}`}>
      <header className="radar-header">
        <div className="radar-brand">
          {board?.logo_url ? (
            <img src={board.logo_url} alt={`${board.business_name} logo`} className="radar-logo-img" />
          ) : (
            <StrizhLogoMark className="radar-logo" />
          )}
          <div className="radar-brand-copy">
            <h1>{board?.business_name || 'STRIZH Queue'}</h1>
            <span>LIVE QUEUE RADAR BOARD</span>
          </div>
        </div>

        <div className="radar-controls">
          <div className={`radar-connection ${isOnline ? 'is-online' : 'is-offline'}`} role="status">
            <i />{isOnline ? 'LIVE' : 'CONNECTION LOST'}
          </div>
          <div className="radar-clock" aria-label="Current date and time">
            <strong>{formatClock(clockNow)}</strong>
            <span>{formatDate(clockNow)}</span>
          </div>
          <button type="button" className={`radar-ctrl-btn ${soundOn ? 'is-active' : ''}`} aria-pressed={soundOn} onClick={() => {
            const next = !soundOn
            setSoundOn(next)
            if (next) playCallChime()
          }}>
            <span aria-hidden="true">{soundOn ? '◖))' : '◖×'}</span>{soundOn ? 'Sound on' : 'Sound off'}
          </button>
          <button type="button" className="radar-ctrl-btn" onClick={toggleFullscreen}>
            <span aria-hidden="true">{isFullscreen ? '↙' : '⛶'}</span>{isFullscreen ? 'Exit full screen' : 'Full screen'}
          </button>
        </div>
      </header>

      {board && (stations.length > 1 || services.length > 1) && (
        <div className="radar-filters" aria-label="Board filters">
          {stations.length > 1 && <label>
            <span>Station</span>
            <select value={stationFilter} onChange={(event) => setStationFilter(event.target.value)}>
              <option value="all">All stations</option>
              {stations.map((station) => <option value={station} key={station}>{station}</option>)}
            </select>
          </label>}
          {services.length > 1 && <label>
            <span>Service</span>
            <select value={serviceFilter} onChange={(event) => setServiceFilter(event.target.value)}>
              <option value="all">All services</option>
              {services.map((service) => <option value={service} key={service}>{service}</option>)}
            </select>
          </label>}
        </div>
      )}

      {!board && loading && <div className="radar-center-msg">Connecting to live queue display…</div>}
      {!board && !loading && error && <div className="radar-center-msg"><h2>Radar Board unavailable</h2><p>{error}</p></div>}

      {board && (
        <div className="radar-layout">
          {!isOnline && <div className="radar-offline-banner" role="status">Connection interrupted — showing the last confirmed queue state.</div>}
          <section className="radar-serving-panel" aria-live="polite" aria-atomic="true">
            <div className="radar-serving-topline">
              <span className="radar-label"><i />NOW SERVING</span>
              {primaryActive && <span className="radar-live-tag">LIVE CALL</span>}
            </div>
            {primaryActive ? (
              <div className="radar-now-card" key={`${primaryActive.ticket_number}-${primaryActive.status}`}>
                <strong className="radar-huge-ticket">{primaryActive.ticket_number}</strong>
                <div className="radar-ticket-meta">
                  <span className="radar-service-name">{primaryActive.service_name}</span>
                  {board.show_stations && <span className="radar-station-pill">{primaryActive.station_name}</span>}
                  {board.show_staff && primaryActive.staff_name && <span className="radar-staff-name">with {primaryActive.staff_name}</span>}
                </div>
              </div>
            ) : (
              <div className="radar-empty-state">
                <div className="radar-scope" aria-hidden="true"><i /><b /><span /></div>
                <strong>WAITING FOR NEXT CUSTOMER</strong>
                <span>We’ll display the next call here.</span>
              </div>
            )}
          </section>

          {board.show_stations && serving.length > 1 && (
            <section className="radar-station-grid" aria-label="Tickets being served by station">
              {serving.slice(primaryActive ? 1 : 0).map((ticket) => <article className="radar-station-card" key={`${ticket.station_name}-${ticket.ticket_number}`}>
                <span>{ticket.station_name}</span><strong>{ticket.ticket_number}</strong><small>{ticket.service_name}</small>
              </article>)}
            </section>
          )}

          <div className="radar-lower-grid">
            <section className="radar-panel radar-upcoming-panel">
              <div className="radar-panel-heading"><div><span className="radar-kicker">QUEUE PREVIEW</span><h2>Up next</h2></div><span className="radar-count-pill">{upcoming.length} tickets</span></div>
              <div className="radar-upcoming-list">
                {upcoming.map((ticket, index) => <article className="radar-upcoming-row" key={ticket.ticket_number}>
                  <span className="radar-pos">{String(index + 1).padStart(2, '0')}</span>
                  <strong>{ticket.ticket_number}</strong>
                  <span className="radar-up-service">{ticket.service_name}</span>
                  {board.show_stations && <span className="radar-up-station">{ticket.station_name}</span>}
                </article>)}
                {upcoming.length === 0 && <div className="radar-quiet-empty">No one is waiting in this view.</div>}
              </div>
              <div className="radar-summary-strip">
                <div><span className="radar-summary-icon">⌛</span><span>Waiting</span><strong>{board.summary.waiting_count}</strong></div>
                <div><span className="radar-summary-icon radar-summary-icon--green">●</span><span>Being served</span><strong>{board.summary.serving_count}</strong></div>
                <div><span className="radar-summary-icon">✓</span><span>Completed today</span><strong>{board.summary.completed_today}</strong></div>
              </div>
            </section>

            <section className="radar-panel radar-recent-panel">
              <div className="radar-panel-heading"><div><span className="radar-kicker">LIVE ACTIVITY</span><h2>Recent calls</h2></div><span className="radar-pulse-mark" aria-label="Updating" /></div>
              <div className="radar-recent-list">
                {recentActivity.map((ticket, index) => <article className="radar-recent-row" key={`${ticket.ticket_number}-${ticket.called_at || index}`}>
                  <div className="radar-recent-ticket"><strong>{ticket.ticket_number}</strong><span className={`radar-status-chip ${ticket.status === 'being_served' ? 'is-serving' : ''}`}>{ticket.status === 'being_served' ? 'Serving' : 'Called'}</span></div>
                  <span className="radar-recent-service">{ticket.service_name}{board.show_stations ? ` · ${ticket.station_name}` : ''}</span>
                  <time>{formatCalledTime(ticket.called_at)}</time>
                </article>)}
                {recentActivity.length === 0 && <div className="radar-quiet-empty">New calls will appear here.</div>}
              </div>
            </section>
          </div>

          {board.announcement && <footer className="radar-announcement"><span>NOTICE</span><p>{board.announcement}</p></footer>}
          {error && isOnline && <div className="radar-soft-warning" role="status">Live refresh delayed. Keeping the last confirmed queue state.</div>}
        </div>
      )}
    </main>
  )
}
