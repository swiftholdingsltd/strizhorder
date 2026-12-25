import { useEffect, useRef, useState } from 'react'
import { StrizhLogoMark } from './Icons'
import type { QueueTicketRecord } from '../lib/offlineQueue'

type RadarBoardPayload = {
  business_name: string
  logo_url: string | null
  theme: 'light' | 'dark' | 'navy'
  show_stations: boolean
  sound_enabled: boolean
  announcement: string
  serving: Array<{ ticket_number: string; service_name: string; station_name: string; status: string; updated_at: string }>
  recently_called: Array<{ ticket_number: string; service_name: string; station_name: string; called_at: string }>
  upcoming: Array<{ ticket_number: string; service_name: string; priority: number }>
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
    gain.gain.setValueAtTime(0.18, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.58)
  } catch {
    // Browser autoplay policy may require user interaction first
  }
}

export function PublicRadarBoard({ slug, displayToken }: { slug: string; displayToken: string }) {
  const [board, setBoard] = useState<RadarBoardPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [soundOn, setSoundOn] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [clockText, setClockText] = useState(() =>
    new Intl.DateTimeFormat('en-UG', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(new Date()),
  )
  const lastCalledRef = useRef<string>('')

  async function fetchBoard() {
    if (!displayToken) {
      setError('Display access token is required. Open the Radar Board link from your STRIZH Queue Dashboard.')
      setLoading(false)
      return
    }
    try {
      const res = await fetch(`/api/public/q/${encodeURIComponent(slug)}/board?token=${encodeURIComponent(displayToken)}`)
      const data = await res.json() as RadarBoardPayload & { error?: string }
      if (!res.ok) throw new Error(data.error || 'Unable to load Radar Board.')
      setBoard(data)
      setError('')

      const newestCalled = data.recently_called[0]?.ticket_number || data.serving[0]?.ticket_number || ''
      if (newestCalled && lastCalledRef.current && newestCalled !== lastCalledRef.current && soundOn && data.sound_enabled) {
        playCallChime()
      }
      if (newestCalled) lastCalledRef.current = newestCalled
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Radar Board.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchBoard()
    const poll = window.setInterval(fetchBoard, 5000)
    const clock = window.setInterval(() => {
      setClockText(
        new Intl.DateTimeFormat('en-UG', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(new Date()),
      )
    }, 1000)

    // Listen for same-device offline local queue broadcasts!
    let bc: BroadcastChannel | null = null
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('strizh-queue-local')
      bc.onmessage = (event) => {
        const msg = event.data as { type?: string; slug?: string; tickets?: QueueTicketRecord[] }
        if (msg?.type === 'local_tickets_updated' && msg.slug === slug && Array.isArray(msg.tickets)) {
          setBoard((prev) => {
            if (!prev) return prev
            const serving = msg.tickets!
              .filter((t) => t.status === 'being_served')
              .map((t) => ({ ticket_number: t.ticket_number, service_name: t.service_name, station_name: t.station_name || 'Service Desk', status: t.status, updated_at: t.updated_at }))
            const called = msg.tickets!
              .filter((t) => t.status === 'called')
              .slice(0, 6)
              .map((t) => ({ ticket_number: t.ticket_number, service_name: t.service_name, station_name: t.station_name || 'Service Desk', called_at: t.called_at || t.updated_at }))
            const upcoming = msg.tickets!
              .filter((t) => t.status === 'waiting')
              .slice(0, 6)
              .map((t) => ({ ticket_number: t.ticket_number, service_name: t.service_name, priority: t.priority }))
            return {
              ...prev,
              serving,
              recently_called: called,
              upcoming,
              summary: {
                waiting_count: msg.tickets!.filter((t) => t.status === 'waiting').length,
                serving_count: serving.length,
                completed_today: msg.tickets!.filter((t) => t.status === 'completed').length,
              },
            }
          })
        }
      }
    }

    return () => {
      window.clearInterval(poll)
      window.clearInterval(clock)
      bc?.close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, displayToken, soundOn])

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => undefined)
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => undefined)
    }
  }

  const themeClass = board?.theme ? `radar-board--${board.theme}` : 'radar-board--navy'
  const primaryActive = board?.recently_called[0] || board?.serving[0] || null

  return (
    <main className={`radar-board ${themeClass}`}>
      <header className="radar-header">
        <div className="radar-brand">
          {board?.logo_url ? (
            <img src={board.logo_url} alt={board.business_name} className="radar-logo-img" />
          ) : (
            <StrizhLogoMark className="radar-logo" />
          )}
          <div>
            <h1>{board?.business_name || 'STRIZH Queue'}</h1>
            <span>Live Queue Radar Board</span>
          </div>
        </div>

        <div className="radar-controls">
          <div className="radar-clock">{clockText}</div>
          <button
            type="button"
            className="radar-ctrl-btn"
            onClick={() => {
              setSoundOn((s) => !s)
              if (!soundOn) playCallChime()
            }}
          >
            {soundOn ? '🔔 Sound On' : '🔕 Muted'}
          </button>
          <button type="button" className="radar-ctrl-btn" onClick={toggleFullscreen}>
            {isFullscreen ? 'Exit Full Screen' : '⛶ Full Screen'}
          </button>
        </div>
      </header>

      {loading && <div className="radar-center-msg">Connecting to live queue display…</div>}

      {!loading && error && (
        <div className="radar-center-msg">
          <h2>Radar Board Unavailable</h2>
          <p>{error}</p>
        </div>
      )}

      {!loading && board && (
        <div className="radar-grid">
          {/* Left Hero: Now Serving & Recently Called */}
          <section className="radar-panel radar-panel--hero">
            <span className="radar-label">NOW CALLING / SERVING</span>
            {primaryActive ? (
              <div className="radar-now-card">
                <strong className="radar-huge-ticket">{primaryActive.ticket_number}</strong>
                {board.show_stations && (
                  <div className="radar-station-pill">{primaryActive.station_name}</div>
                )}
                <div className="radar-service-name">{primaryActive.service_name}</div>
              </div>
            ) : (
              <div className="radar-now-card radar-now-card--empty">
                <strong>—</strong>
                <div className="radar-service-name">Waiting for next customer</div>
              </div>
            )}

            <div className="radar-sub-section">
              <span className="radar-label">ACTIVE &amp; RECENTLY CALLED</span>
              <div className="radar-called-grid">
                {[...board.serving, ...board.recently_called].slice(0, 6).map((item, idx) => (
                  <div className="radar-called-tile" key={`${item.ticket_number}-${idx}`}>
                    <strong>{item.ticket_number}</strong>
                    {board.show_stations && <span>{item.station_name}</span>}
                    <small>{item.service_name}</small>
                  </div>
                ))}
                {board.serving.length === 0 && board.recently_called.length === 0 && (
                  <div className="radar-empty-note">No active calls yet.</div>
                )}
              </div>
            </div>
          </section>

          {/* Right Panel: Upcoming Queue + Summary */}
          <section className="radar-panel radar-panel--side">
            <span className="radar-label">UP NEXT IN QUEUE</span>
            <div className="radar-upcoming-list">
              {board.upcoming.map((u, i) => (
                <div className="radar-upcoming-row" key={`${u.ticket_number}-${i}`}>
                  <span className="radar-pos">#{i + 1}</span>
                  <strong>{u.ticket_number}</strong>
                  <span className="radar-up-service">{u.service_name}</span>
                </div>
              ))}
              {board.upcoming.length === 0 && (
                <div className="radar-empty-note">Queue is clear — walk right in!</div>
              )}
            </div>

            <div className="radar-summary-strip">
              <div>
                <span>Waiting</span>
                <strong>{board.summary.waiting_count}</strong>
              </div>
              <div>
                <span>Serving</span>
                <strong>{board.summary.serving_count}</strong>
              </div>
              <div>
                <span>Completed</span>
                <strong>{board.summary.completed_today}</strong>
              </div>
            </div>
          </section>
        </div>
      )}

      {board?.announcement && (
        <footer className="radar-announcement">
          <span>NOTICE</span>
          <p>{board.announcement}</p>
        </footer>
      )}
    </main>
  )
}
