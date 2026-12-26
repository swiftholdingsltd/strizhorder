import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import QRCode from 'qrcode'
import {
  ArrowRightIcon,
  FeatureTelegramIcon,
  FeatureWhatsAppIcon,
  HomeNavIcon,
  InfoNavIcon,
  LikyCoderLogoMark,
  MoonIcon,
  StarNavIcon,
  SunIcon,
  SupportNavIcon,
  TelegramOrbSvg,
  WhatsAppOrbSvg,
} from './Icons'
import {
  DashAiRobotArt,
  DashBarActivityIcon,
  DashBellIcon,
  DashBoltCircleIcon,
  DashBoltPlainIcon,
  DashBotIcon,
  DashCalendarActionIcon,
  DashCalendarIcon,
  DashChatBlueIcon,
  DashCheckGreenIcon,
  DashChevronDownIcon,
  DashCrownIcon,
  DashGroupsIcon,
  DashGrowthChartGraphic,
  DashHealthShieldArt,
  DashHeroLaptopArt,
  DashHistoryIcon,
  DashHomeIcon,
  DashInboxActionIcon,
  DashInboxIcon,
  DashLinkIcon,
  DashOrangeGroupsCircleIcon,
  DashPlaneIcon,
  DashPurpleBotCircleIcon,
  DashQrMiniIcon,
  DashSearchIcon,
  DashSettingsIcon,
  DashShuffleIcon,
  DashStatsBarsIcon,
  DashWhatsAppPhoneArt,
} from './DashboardIcons'
import '../dashboard.css'

type NavId =
  | 'dashboard'
  | 'connections'
  | 'forwarding'
  | 'whatsapp-groups'
  | 'telegram-channels'
  | 'ai-assistant'
  | 'unified-inbox'
  | 'activity-logs'
  | 'settings'

type MobileTabId = 'home' | 'features' | 'about' | 'support'

type DashboardProps = {
  user: User | null
  darkMode: boolean
  onToggleTheme: () => void
  onSignOut: () => void
}

const NAV_ITEMS: Array<{ id: NavId; label: string; badge?: number }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'connections', label: 'Connections' },
  { id: 'forwarding', label: 'Forwarding Rules' },
  { id: 'whatsapp-groups', label: 'WhatsApp Groups' },
  { id: 'telegram-channels', label: 'Telegram Channels' },
  { id: 'ai-assistant', label: 'AI Assistant' },
  { id: 'unified-inbox', label: 'Unified Inbox', badge: 3 },
  { id: 'activity-logs', label: 'Activity Logs' },
  { id: 'settings', label: 'Settings' },
]

const RECENT_MESSAGES = [
  {
    id: 'm1',
    name: 'John Doe',
    preview: 'Thanks for the update!',
    time: '2m ago',
    platform: 'whatsapp' as const,
    avatarBg: 'linear-gradient(135deg, #334e70 0%, #1c2e47 100%)',
    initials: 'JD',
  },
  {
    id: 'm2',
    name: 'Tech Hub',
    preview: 'Great content as always 🚀',
    time: '4m ago',
    platform: 'telegram' as const,
    avatarBg: 'linear-gradient(135deg, #1aa3ff 0%, #0a6be8 100%)',
    initials: 'TH',
    isBrandIcon: true,
  },
  {
    id: 'm3',
    name: 'Sarah Namatovu',
    preview: 'Can you help me with this?',
    time: '6m ago',
    platform: 'whatsapp' as const,
    avatarBg: 'linear-gradient(135deg, #b8734b 0%, #7d4528 100%)',
    initials: 'SN',
  },
  {
    id: 'm4',
    name: 'Developer Group',
    preview: 'New update is out!',
    time: '8m ago',
    platform: 'telegram' as const,
    avatarBg: 'linear-gradient(135deg, #6482ad 0%, #3a547a 100%)',
    initials: 'DG',
    isGroupIcon: true,
  },
]

const ACTIVITY_BARS = [24, 32, 42, 54, 66, 80, 96]

function formatDashClock(date: Date): string {
  const monthDayYear = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${monthDayYear} • ${hh}:${mm}`
}

function renderNavIcon(id: NavId) {
  switch (id) {
    case 'dashboard':
      return <DashHomeIcon />
    case 'connections':
      return <DashLinkIcon />
    case 'forwarding':
      return <DashShuffleIcon />
    case 'whatsapp-groups':
      return <DashGroupsIcon />
    case 'telegram-channels':
      return <DashPlaneIcon />
    case 'ai-assistant':
      return <DashBotIcon />
    case 'unified-inbox':
      return <DashInboxIcon />
    case 'activity-logs':
      return <DashHistoryIcon />
    case 'settings':
      return <DashSettingsIcon />
  }
}

function QrCenterWhatsAppEmblem() {
  return (
    <span className="dash-qr-center-badge" aria-hidden="true">
      <svg viewBox="0 0 36 36" width="34" height="34" fill="none">
        <circle cx="18" cy="18" r="17" fill="#ffffff" />
        <path
          d="M18 6.5c-6.3 0-11.5 5.1-11.5 11.4 0 2.1.6 4.1 1.6 5.8L6.5 29.5l6-1.6c1.7.9 3.5 1.4 5.5 1.4 6.3 0 11.5-5.1 11.5-11.4S24.3 6.5 18 6.5Z"
          stroke="#0b172a"
          strokeWidth="2.4"
          fill="#ffffff"
          strokeLinejoin="round"
        />
        <path
          d="M22.7 20.6c-.3-.1-1.5-.8-1.8-.9-.2-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.2.2-.3.2-.6.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.6-1.5-1.8-.1-.3 0-.4.1-.5.1-.1.3-.3.4-.5.1-.1.2-.3.3-.4.1-.2 0-.3 0-.5-.1-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s1 2.5 1.1 2.7c.1.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.5-.3Z"
          fill="#0b172a"
        />
      </svg>
    </span>
  )
}

export function Dashboard({ user, darkMode, onToggleTheme, onSignOut }: DashboardProps) {
  const [activeNav, setActiveNav] = useState<NavId>('dashboard')
  const [mobileTab, setMobileTab] = useState<MobileTabId>('home')
  const [aiEnabled, setAiEnabled] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [clockText, setClockText] = useState(() => formatDashClock(new Date()))
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [statsRange, setStatsRange] = useState<'7d' | '30d'>('7d')
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const mobileQrRef = useRef<HTMLElement | null>(null)

  const displayName =
    ((user?.user_metadata?.full_name as string | undefined) || 'LUMU JOSHUA').toUpperCase()

  useEffect(() => {
    const id = window.setInterval(() => setClockText(formatDashClock(new Date())), 30_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    let active = true
    QRCode.toDataURL('https://likycoder.personal.hub/wa-pair/session-ready', {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#091529',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      {/* =====================================================================
          DESKTOP DASHBOARD (>= 769px — Zoom-Resilient, Non-Scrollable Sidebar)
         ===================================================================== */}
      <div className="dash-shell dash-desktop-only">
        {/* Left Sidebar */}
        <aside className="dash-sidebar" aria-label="Sidebar navigation">
          <div className="dash-sidebar-top">
            <div className="dash-brand">
              <LikyCoderLogoMark className="dash-brand-logo" />
              <div className="dash-brand-text">
                <span className="dash-brand-name">likyCoder</span>
                <span className="dash-brand-sub">Personal Hub</span>
              </div>
            </div>
            <p className="dash-brand-tagline">Connect • Automate • Grow</p>
          </div>

          <nav className="dash-nav" aria-label="Main menu">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`dash-nav-item ${activeNav === item.id ? 'dash-nav-item--active' : ''}`}
                onClick={() => setActiveNav(item.id)}
              >
                <span className="dash-nav-icon">{renderNavIcon(item.id)}</span>
                <span className="dash-nav-label">{item.label}</span>
                {typeof item.badge === 'number' && (
                  <span className="dash-nav-badge">{item.badge}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="dash-sidebar-bottom">
            <div className="dash-upgrade-card">
              <div className="dash-upgrade-head">
                <span className="dash-upgrade-crown">
                  <DashCrownIcon />
                </span>
                <div>
                  <p className="dash-upgrade-title">Upgrade Experience</p>
                  <p className="dash-upgrade-sub">More control. More power.</p>
                </div>
              </div>
              <button type="button" className="dash-upgrade-btn">
                <span>Learn More</span>
                <ArrowRightIcon />
              </button>
            </div>

            <div className="dash-profile-wrap">
              {profileMenuOpen && (
                <div className="dash-profile-popover" role="menu">
                  <button
                    type="button"
                    className="dash-signout-btn"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false)
                      onSignOut()
                    }}
                  >
                    Sign Out
                  </button>
                </div>
              )}
              <button
                type="button"
                className="dash-profile-card"
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-expanded={profileMenuOpen}
              >
                <span className="dash-profile-avatar" aria-hidden="true">
                  <span className="dash-profile-initials">LJ</span>
                  <span className="dash-profile-online" />
                </span>
                <span className="dash-profile-info">
                  <span className="dash-profile-name">{displayName}</span>
                  <span className="dash-profile-handle">
                    <span className="dash-handle-dot" aria-hidden="true">@</span>
                    <span>likyCoder</span>
                  </span>
                </span>
                <span className="dash-profile-chevron">
                  <DashChevronDownIcon />
                </span>
              </button>
            </div>
          </div>
        </aside>

        {/* Right Workspace */}
        <div className="dash-workspace">
          {/* Top Header Bar */}
          <header className="dash-topbar">
            <label className="dash-search-box">
              <span className="dash-search-icon">
                <DashSearchIcon />
              </span>
              <input
                ref={searchInputRef}
                id="dash-global-search"
                name="search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search anything... (Ctrl + K)"
                aria-label="Search anything"
              />
            </label>

            <div className="dash-topbar-right">
              <span className="dash-status-pill">
                <span className="dash-status-dot" aria-hidden="true" />
                <span>System Online</span>
              </span>

              <span className="dash-topbar-divider" aria-hidden="true" />

              <span className="dash-date-chip">
                <DashCalendarIcon />
                <span>{clockText}</span>
              </span>

              <span className="dash-topbar-divider" aria-hidden="true" />

              <button type="button" className="dash-icon-btn dash-bell-btn" aria-label="Notifications (3 unread)">
                <DashBellIcon />
                <span className="dash-bell-badge">3</span>
              </button>

              <button
                type="button"
                className="dash-icon-btn dash-theme-btn"
                onClick={onToggleTheme}
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {darkMode ? <MoonIcon /> : <SunIcon />}
              </button>
            </div>
          </header>

          {/* Main 3-Row Dashboard Grid */}
          <main className="dash-content">
            {/* Row 1: Hero Welcome Banner + 3 Status Cards */}
            <section className="dash-hero-band" aria-label="Overview">
              <div className="dash-hero-visual">
                <DashHeroLaptopArt />
              </div>

              <div className="dash-hero-right">
                <div className="dash-hero-toprow">
                  <div className="dash-welcome-copy">
                    <h1 className="dash-welcome-title">
                      Welcome back, <span className="dash-welcome-accent">likyCoder!</span>{' '}
                      <span aria-hidden="true">👋</span>
                    </h1>
                    <p className="dash-welcome-sub">
                      Manage your Telegram and WhatsApp from one powerful hub.
                    </p>
                  </div>

                  <div className="dash-quote-box">
                    <div>
                      <p className="dash-quote-title">&ldquo;Build. Automate. Grow.&rdquo;</p>
                      <p className="dash-quote-sub">Your messaging hub, your control.</p>
                    </div>
                    <DashGrowthChartGraphic />
                  </div>
                </div>

                <div className="dash-kpi-grid">
                  {/* Telegram */}
                  <article className="dash-kpi-card">
                    <div className="dash-kpi-top">
                      <div className="dash-kpi-identity">
                        <span className="dash-platform-icon">
                          <TelegramOrbSvg />
                        </span>
                        <div>
                          <h2 className="dash-kpi-name">Telegram</h2>
                          <p className="dash-kpi-sub">Channel Connected</p>
                        </div>
                      </div>
                      <span className="dash-badge dash-badge--active">
                        <span className="dash-badge-check" aria-hidden="true">✓</span>
                        <span>Active</span>
                      </span>
                    </div>
                    <div className="dash-kpi-bottom">
                      <p className="dash-kpi-meta">
                        <strong>1 Channel</strong> • 12.5K Members
                      </p>
                      <svg className="dash-sparkline" viewBox="0 0 110 38" fill="none" aria-hidden="true">
                        <defs>
                          <linearGradient id="spark-blue" x1="0" y1="0" x2="0" y2="38" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#178aff" stopOpacity="0.32" />
                            <stop offset="100%" stopColor="#178aff" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M4 34 C 24 30, 32 16, 48 20 C 66 24, 74 12, 88 15 C 96 17, 102 8, 108 5 L 108 38 L 4 38 Z"
                          fill="url(#spark-blue)"
                        />
                        <path
                          d="M4 34 C 24 30, 32 16, 48 20 C 66 24, 74 12, 88 15 C 96 17, 102 8, 108 5"
                          stroke="#198cff"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  </article>

                  {/* WhatsApp */}
                  <article className="dash-kpi-card">
                    <div className="dash-kpi-top">
                      <div className="dash-kpi-identity">
                        <span className="dash-platform-icon">
                          <WhatsAppOrbSvg />
                        </span>
                        <div>
                          <h2 className="dash-kpi-name">WhatsApp</h2>
                          <p className="dash-kpi-sub">Pair Your Device</p>
                        </div>
                      </div>
                      <span className="dash-badge dash-badge--warn">
                        <span className="dash-badge-warn-icon" aria-hidden="true">!</span>
                        <span>Not Connected</span>
                      </span>
                    </div>
                    <div className="dash-kpi-bottom">
                      <p className="dash-kpi-meta">Scan QR Code to connect</p>
                      <svg className="dash-sparkline" viewBox="0 0 110 38" fill="none" aria-hidden="true">
                        <defs>
                          <linearGradient id="spark-green" x1="0" y1="0" x2="0" y2="38" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#18c96b" stopOpacity="0.32" />
                            <stop offset="100%" stopColor="#18c96b" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M4 34 C 20 26, 30 30, 44 21 C 58 12, 70 16, 84 18 C 94 19, 100 10, 108 6 L 108 38 L 4 38 Z"
                          fill="url(#spark-green)"
                        />
                        <path
                          d="M4 34 C 20 26, 30 30, 44 21 C 58 12, 70 16, 84 18 C 94 19, 100 10, 108 6"
                          stroke="#18c96b"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  </article>

                  {/* Total Activity */}
                  <article className="dash-kpi-card dash-kpi-card--activity">
                    <div className="dash-activity-left">
                      <div className="dash-activity-title">
                        <DashBarActivityIcon />
                        <span>Total Activity</span>
                      </div>
                      <p className="dash-activity-value">435</p>
                      <p className="dash-activity-trend">
                        <span className="dash-trend-pill">↑ 18%</span>
                        <span>vs last week</span>
                      </p>
                    </div>

                    <div className="dash-activity-bars" aria-hidden="true">
                      {ACTIVITY_BARS.map((height, idx) => (
                        <span
                          key={idx}
                          className="dash-activity-bar"
                          style={{ height: `${height}%`, opacity: 0.45 + idx * 0.09 }}
                        />
                      ))}
                    </div>
                  </article>
                </div>
              </div>
            </section>

            {/* Row 2: WhatsApp QR + Recent Messages + AI Assistant */}
            <section className="dash-row-mid" aria-label="Device connection, messages, and AI assistant">
              {/* WhatsApp Device Connection */}
              <article className="dash-card dash-qr-card">
                <div className="dash-card-head">
                  <div className="dash-card-title-wrap">
                    <span className="dash-card-title-icon">
                      <FeatureWhatsAppIcon />
                    </span>
                    <h2 className="dash-card-title">WhatsApp Device Connection</h2>
                  </div>
                  <button type="button" className="dash-help-pill">
                    <span className="dash-help-q" aria-hidden="true">?</span>
                    <span>Help</span>
                  </button>
                </div>

                <div className="dash-qr-body">
                  <div className="dash-qr-frame">
                    {qrDataUrl ? (
                      <img src={qrDataUrl} alt="WhatsApp Pairing QR Code" className="dash-qr-img" />
                    ) : (
                      <div className="dash-qr-placeholder" />
                    )}
                    <QrCenterWhatsAppEmblem />
                  </div>

                  <div className="dash-qr-instructions">
                    <h3 className="dash-qr-heading">Scan QR Code</h3>
                    <p className="dash-qr-copy">
                      Open WhatsApp on your phone, go to Linked Devices and scan the QR code above.
                    </p>
                    <div className="dash-qr-waiting-box">
                      <span className="dash-spinner" aria-hidden="true" />
                      <div>
                        <p className="dash-waiting-title">Waiting for connection...</p>
                        <p className="dash-waiting-sub">This will update automatically</p>
                      </div>
                    </div>
                  </div>

                  <div className="dash-qr-phone">
                    <DashWhatsAppPhoneArt />
                  </div>
                </div>
              </article>

              {/* Recent Messages */}
              <article className="dash-card dash-messages-card">
                <div className="dash-card-head">
                  <div className="dash-card-title-wrap">
                    <DashChatBlueIcon />
                    <h2 className="dash-card-title">Recent Messages</h2>
                  </div>
                  <button type="button" className="dash-text-link" onClick={() => setActiveNav('unified-inbox')}>
                    <span>View All</span>
                    <ArrowRightIcon />
                  </button>
                </div>

                <ul className="dash-message-list">
                  {RECENT_MESSAGES.map((msg) => (
                    <li key={msg.id} className="dash-message-item">
                      <span className="dash-unread-dot" aria-hidden="true" />
                      <span className="dash-msg-avatar" style={{ background: msg.avatarBg }}>
                        {msg.isBrandIcon ? (
                          <DashPlaneIcon />
                        ) : msg.isGroupIcon ? (
                          <DashGroupsIcon />
                        ) : (
                          <span>{msg.initials}</span>
                        )}
                        <span className={`dash-msg-platform dash-msg-platform--${msg.platform}`} aria-hidden="true">
                          {msg.platform === 'whatsapp' ? <FeatureWhatsAppIcon /> : <FeatureTelegramIcon />}
                        </span>
                      </span>
                      <div className="dash-msg-copy">
                        <p className="dash-msg-name">{msg.name}</p>
                        <p className="dash-msg-preview">{msg.preview}</p>
                      </div>
                      <span className="dash-msg-time">{msg.time}</span>
                    </li>
                  ))}
                </ul>
              </article>

              {/* AI Assistant */}
              <article className="dash-card dash-ai-card">
                <div className="dash-card-head">
                  <div className="dash-card-title-wrap">
                    <span className="dash-ai-head-icon">
                      <DashBotIcon />
                    </span>
                    <h2 className="dash-card-title">AI Assistant</h2>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={aiEnabled}
                    aria-label="Toggle AI Assistant automatic replies"
                    className={`dash-toggle ${aiEnabled ? 'dash-toggle--on' : ''}`}
                    onClick={() => setAiEnabled((on) => !on)}
                  >
                    <span className="dash-toggle-thumb" />
                  </button>
                </div>

                <p className="dash-ai-status">
                  {aiEnabled ? 'Automatic replies are active' : 'Automatic replies are paused'}
                </p>

                <div className="dash-ai-middle">
                  <div className="dash-ai-robot-wrap">
                    <DashAiRobotArt />
                  </div>
                  <ul className="dash-ai-checklist">
                    <li>
                      <DashCheckGreenIcon />
                      <span>Smart Responses</span>
                    </li>
                    <li>
                      <DashCheckGreenIcon />
                      <span>Context Aware</span>
                    </li>
                    <li>
                      <DashCheckGreenIcon />
                      <span>Multi-Language</span>
                    </li>
                    <li>
                      <DashCheckGreenIcon />
                      <span>24/7 Support</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  className="dash-manage-ai-btn"
                  onClick={() => setActiveNav('ai-assistant')}
                >
                  <DashSettingsIcon />
                  <span>Manage AI</span>
                </button>
              </article>
            </section>

            {/* Row 3: Quick Actions + Forwarding Overview + Health Banner */}
            <section className="dash-row-bot" aria-label="Quick actions, forwarding overview, and system status">
              {/* Quick Actions */}
              <article className="dash-card dash-quick-card">
                <div className="dash-card-head dash-card-head--tight">
                  <div className="dash-card-title-wrap">
                    <DashBoltCircleIcon />
                    <h2 className="dash-card-title">Quick Actions</h2>
                  </div>
                </div>

                <div className="dash-quick-grid">
                  <button type="button" className="dash-quick-tile" onClick={() => setActiveNav('telegram-channels')}>
                    <span className="dash-quick-icon dash-quick-icon--blue">
                      <DashPlaneIcon />
                    </span>
                    <span className="dash-quick-label">
                      New
                      <br />
                      Telegram Post
                    </span>
                  </button>

                  <button type="button" className="dash-quick-tile" onClick={() => setActiveNav('whatsapp-groups')}>
                    <span className="dash-quick-icon dash-quick-icon--green">
                      <DashGroupsIcon />
                    </span>
                    <span className="dash-quick-label">
                      Manage
                      <br />
                      Groups
                    </span>
                  </button>

                  <button type="button" className="dash-quick-tile" onClick={() => setActiveNav('unified-inbox')}>
                    {darkMode && <span className="dash-quick-badge">3</span>}
                    <span className="dash-quick-icon">
                      <DashInboxActionIcon />
                    </span>
                    <span className="dash-quick-label">View Inbox</span>
                  </button>

                  <button type="button" className="dash-quick-tile">
                    <span className="dash-quick-icon">
                      <DashCalendarActionIcon />
                    </span>
                    <span className="dash-quick-label">
                      Schedule
                      <br />
                      Message
                    </span>
                  </button>

                  <button type="button" className="dash-quick-tile" onClick={() => setActiveNav('settings')}>
                    <span className="dash-quick-icon dash-quick-icon--slate">
                      <DashSettingsIcon />
                    </span>
                    <span className="dash-quick-label">
                      Open
                      <br />
                      Settings
                    </span>
                  </button>
                </div>
              </article>

              {/* Forwarding Overview */}
              <article className="dash-card dash-forward-card">
                <div className="dash-card-head dash-card-head--tight">
                  <div className="dash-card-title-wrap">
                    <span className="dash-forward-head-icon">
                      <DashShuffleIcon />
                    </span>
                    <h2 className="dash-card-title">Forwarding Overview</h2>
                  </div>
                  <button type="button" className="dash-text-link" onClick={() => setActiveNav('forwarding')}>
                    <span>Configure</span>
                    <ArrowRightIcon />
                  </button>
                </div>

                <div className="dash-forward-flow">
                  <div className="dash-forward-node">
                    <span className="dash-forward-orb">
                      <TelegramOrbSvg />
                    </span>
                    <span className="dash-forward-name">Telegram</span>
                    <span className="dash-forward-sub">(Channel)</span>
                  </div>

                  <span className="dash-forward-arrow" aria-hidden="true">→</span>

                  <div className="dash-forward-node">
                    <span className="dash-forward-orb">
                      <WhatsAppOrbSvg />
                    </span>
                    <span className="dash-forward-name">WhatsApp</span>
                    <span className="dash-forward-sub">(Groups)</span>
                  </div>

                  <span className="dash-forward-pill">
                    <span className="dash-status-dot" aria-hidden="true" />
                    <span>Active</span>
                  </span>
                </div>
              </article>

              {/* Everything is running smoothly! */}
              <article className="dash-health-card">
                <div className="dash-health-waves" aria-hidden="true" />
                <div className="dash-health-inner">
                  <DashHealthShieldArt />
                  <div className="dash-health-copy">
                    <h2 className="dash-health-title">Everything is running smoothly!</h2>
                    <p className="dash-health-sub">Your messaging hub is healthy and ready to use.</p>
                  </div>
                </div>
              </article>
            </section>
          </main>
        </div>
      </div>

      {/* =====================================================================
          MOBILE DASHBOARD (<= 768px — Exact Match to Uploaded Mobile Picture)
         ===================================================================== */}
      <div className="mdash-shell dash-mobile-only">
        {/* Mobile Header */}
        <header className="mdash-header">
          <div className="mdash-brand">
            <LikyCoderLogoMark className="mdash-logo" />
            <div className="mdash-brand-text">
              <span className="mdash-brand-name">likyCoder</span>
              <span className="mdash-brand-sub">Personal Hub</span>
            </div>
          </div>

          <div className="mdash-header-right">
            <span className="mdash-online-pill">
              <span className="dash-status-dot" aria-hidden="true" />
              <span>System Online</span>
            </span>

            <button type="button" className="mdash-circle-btn" aria-label="Notifications (3 unread)">
              <DashBellIcon />
              <span className="dash-bell-badge">3</span>
            </button>

            <button
              type="button"
              className="mdash-circle-btn"
              onClick={onToggleTheme}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? <SunIcon /> : <MoonIcon />}
            </button>
          </div>
        </header>

        <main className="mdash-main">
          {/* 1. Welcome Hero Card */}
          <section className="mdash-hero" aria-label="Welcome">
            <div className="mdash-hero-art">
              <DashHeroLaptopArt />
            </div>
            <div className="mdash-hero-copy">
              <h1 className="mdash-hero-title">
                Welcome back,
                <br />
                <span className="dash-welcome-accent">likyCoder!</span> <span aria-hidden="true">👋</span>
              </h1>
              <p className="mdash-hero-sub">
                Manage your Telegram and WhatsApp from one powerful hub.
              </p>
            </div>
            <div className="mdash-hero-chart">
              <DashGrowthChartGraphic />
            </div>
          </section>

          {/* 2. Platform Status 2-Col Row (Telegram | WhatsApp) */}
          <section className="mdash-two-col" aria-label="Connected platforms">
            <article className="mdash-card mdash-platform-card mdash-platform-card--tg">
              <div className="mdash-platform-top">
                <span className="mdash-platform-orb">
                  <TelegramOrbSvg />
                </span>
                <span className="mdash-status-badge mdash-status-badge--active">
                  <span className="mdash-badge-dot-check" aria-hidden="true">✓</span>
                  <span>Active</span>
                </span>
              </div>
              <h2 className="mdash-platform-name">Telegram</h2>
              <p className="mdash-platform-meta">1 Channel • 12.5K Members</p>
              <button type="button" className="mdash-pill-cta" onClick={() => setActiveNav('telegram-channels')}>
                <span>View Channels</span>
                <ArrowRightIcon />
              </button>
            </article>

            <article className="mdash-card mdash-platform-card mdash-platform-card--wa">
              <div className="mdash-platform-top">
                <span className="mdash-platform-orb">
                  <WhatsAppOrbSvg />
                </span>
                <span className="mdash-status-badge mdash-status-badge--warn">
                  <span className="mdash-badge-dot-warn" aria-hidden="true">!</span>
                  <span>Not Connected</span>
                </span>
              </div>
              <h2 className="mdash-platform-name">WhatsApp</h2>
              <p className="mdash-platform-meta">Scan QR Code to connect</p>
              <button
                type="button"
                className="mdash-pill-cta mdash-pill-cta--dark"
                onClick={() => mobileQrRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              >
                <DashQrMiniIcon />
                <span>Scan QR</span>
              </button>
            </article>
          </section>

          {/* 3. Scan QR Code Card */}
          <section ref={mobileQrRef} className="mdash-card mdash-qr-card" aria-label="Scan QR Code">
            <div className="mdash-qr-left">
              <div className="mdash-section-head">
                <span className="mdash-head-icon">
                  <DashQrMiniIcon />
                </span>
                <h2 className="mdash-section-title">Scan QR Code</h2>
              </div>
              <p className="mdash-qr-copy">
                Open WhatsApp on your phone, go to Linked Devices and scan the QR code above.
              </p>
              <div className="mdash-waiting-box">
                <span className="dash-spinner mdash-spinner" aria-hidden="true" />
                <div>
                  <p className="mdash-waiting-title">Waiting for connection...</p>
                  <p className="mdash-waiting-sub">This will update automatically</p>
                </div>
              </div>
            </div>

            <div className="mdash-qr-right">
              <div className="mdash-qr-frame">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="WhatsApp Pairing QR Code" className="dash-qr-img" />
                ) : (
                  <div className="dash-qr-placeholder" />
                )}
                <QrCenterWhatsAppEmblem />
              </div>
            </div>
          </section>

          {/* 4. AI Assistant + Recent Messages 2-Col Row */}
          <section className="mdash-two-col mdash-ai-msg-row" aria-label="AI Assistant and Recent Messages">
            {/* AI Assistant */}
            <article className="mdash-card mdash-ai-card">
              <div className="mdash-card-head">
                <div className="mdash-section-head">
                  <span className="mdash-head-icon mdash-head-icon--blue">
                    <DashBotIcon />
                  </span>
                  <h2 className="mdash-section-title">AI Assistant</h2>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={aiEnabled}
                  aria-label="Toggle AI Assistant"
                  className={`mdash-toggle ${aiEnabled ? 'mdash-toggle--on' : ''}`}
                  onClick={() => setAiEnabled((on) => !on)}
                >
                  <span className="mdash-toggle-thumb" />
                </button>
              </div>

              <div className="mdash-ai-body">
                <div className="mdash-ai-robot">
                  <DashAiRobotArt />
                </div>
                <ul className="mdash-ai-list">
                  <li>
                    <DashCheckGreenIcon />
                    <span>Smart Responses</span>
                  </li>
                  <li>
                    <DashCheckGreenIcon />
                    <span>Context Aware</span>
                  </li>
                  <li>
                    <DashCheckGreenIcon />
                    <span>Multi-Language</span>
                  </li>
                  <li>
                    <DashCheckGreenIcon />
                    <span>24/7 Support</span>
                  </li>
                </ul>
              </div>

              <button type="button" className="mdash-manage-ai-btn">
                <DashSettingsIcon />
                <span>Manage AI</span>
              </button>
            </article>

            {/* Recent Messages (3 rows as in picture) */}
            <article className="mdash-card mdash-msg-card">
              <div className="mdash-card-head">
                <div className="mdash-section-head">
                  <span className="mdash-head-icon mdash-head-icon--blue">
                    <DashHistoryIcon />
                  </span>
                  <h2 className="mdash-section-title">Recent Messages</h2>
                </div>
                <button type="button" className="mdash-view-all">
                  <span>View All</span>
                  <ArrowRightIcon />
                </button>
              </div>

              <ul className="mdash-msg-list">
                {RECENT_MESSAGES.slice(0, 3).map((msg) => (
                  <li key={msg.id} className="mdash-msg-item">
                    <span
                      className={`mdash-msg-dot mdash-msg-dot--${msg.platform}`}
                      aria-hidden="true"
                    />
                    <span className="mdash-msg-avatar" style={{ background: msg.avatarBg }}>
                      {msg.isBrandIcon ? <DashPlaneIcon /> : <span>{msg.initials}</span>}
                      <span className="mdash-msg-mini-badge" aria-hidden="true">
                        {msg.platform === 'whatsapp' ? <FeatureWhatsAppIcon /> : <FeatureTelegramIcon />}
                      </span>
                    </span>
                    <div className="mdash-msg-copy">
                      <p className="mdash-msg-name">{msg.name}</p>
                      <p className="mdash-msg-preview">{msg.preview}</p>
                    </div>
                    <span className="mdash-msg-time">{msg.time}</span>
                  </li>
                ))}
              </ul>
            </article>
          </section>

          {/* 5. Quick Actions (4 tiles as in picture) */}
          <section className="mdash-card mdash-quick-card" aria-label="Quick Actions">
            <div className="mdash-section-head mdash-quick-head">
              <DashBoltPlainIcon />
              <h2 className="mdash-section-title">Quick Actions</h2>
            </div>

            <div className="mdash-quick-grid">
              <button type="button" className="mdash-quick-tile">
                <span className="mdash-qicon mdash-qicon--blue">
                  <DashPlaneIcon />
                </span>
                <span className="mdash-qlabel">
                  New
                  <br />
                  Telegram Post
                </span>
              </button>

              <button type="button" className="mdash-quick-tile">
                <span className="mdash-qicon mdash-qicon--green">
                  <DashGroupsIcon />
                </span>
                <span className="mdash-qlabel">
                  Manage
                  <br />
                  Groups
                </span>
              </button>

              <button type="button" className="mdash-quick-tile">
                <span className="mdash-qbadge">3</span>
                <span className="mdash-qicon">
                  <DashCalendarActionIcon />
                </span>
                <span className="mdash-qlabel">View Inbox</span>
              </button>

              <button type="button" className="mdash-quick-tile">
                <span className="mdash-qicon mdash-qicon--slate">
                  <DashSettingsIcon />
                </span>
                <span className="mdash-qlabel">
                  Schedule
                  <br />
                  Message
                </span>
              </button>
            </div>
          </section>

          {/* 6. Connection Statistics (4 mini cards as in picture) */}
          <section className="mdash-card mdash-stats-card" aria-label="Connection Statistics">
            <div className="mdash-card-head mdash-stats-head">
              <div className="mdash-section-head">
                <DashStatsBarsIcon />
                <h2 className="mdash-section-title">Connection Statistics</h2>
              </div>
              <button
                type="button"
                className="mdash-range-pill"
                onClick={() => setStatsRange((r) => (r === '7d' ? '30d' : '7d'))}
              >
                <span>{statsRange === '7d' ? 'Last 7 Days' : 'Last 30 Days'}</span>
                <DashChevronDownIcon />
              </button>
            </div>

            <div className="mdash-stats-grid">
              <article className="mdash-stat-mini mdash-stat-mini--blue">
                <div className="mdash-stat-top">
                  <span className="mdash-stat-ico">
                    <FeatureTelegramIcon />
                  </span>
                  <div className="mdash-stat-head-copy">
                    <span className="mdash-stat-label">Telegram Posts</span>
                    <strong className="mdash-stat-val">{statsRange === '7d' ? '248' : '942'}</strong>
                  </div>
                </div>
                <div className="mdash-stat-bot">
                  <span className="mdash-stat-up">↑ 12%</span>
                  <svg className="mdash-mini-spark" viewBox="0 0 60 22" fill="none" aria-hidden="true">
                    <path d="M2 20 C 12 18, 18 10, 28 13 C 38 16, 46 6, 58 4 L 58 22 L 2 22 Z" fill="#1888ff" fillOpacity="0.22" />
                    <path d="M2 20 C 12 18, 18 10, 28 13 C 38 16, 46 6, 58 4" stroke="#1888ff" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
              </article>

              <article className="mdash-stat-mini mdash-stat-mini--green">
                <div className="mdash-stat-top">
                  <span className="mdash-stat-ico">
                    <FeatureWhatsAppIcon />
                  </span>
                  <div className="mdash-stat-head-copy">
                    <span className="mdash-stat-label">WhatsApp Messages</span>
                    <strong className="mdash-stat-val">{statsRange === '7d' ? '187' : '730'}</strong>
                  </div>
                </div>
                <div className="mdash-stat-bot">
                  <span className="mdash-stat-up">↑ 18%</span>
                  <svg className="mdash-mini-spark" viewBox="0 0 60 22" fill="none" aria-hidden="true">
                    <path d="M2 20 C 14 16, 20 11, 30 13 C 40 15, 48 6, 58 3 L 58 22 L 2 22 Z" fill="#17c768" fillOpacity="0.24" />
                    <path d="M2 20 C 14 16, 20 11, 30 13 C 40 15, 48 6, 58 3" stroke="#17c768" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
              </article>

              <article className="mdash-stat-mini mdash-stat-mini--purple">
                <div className="mdash-stat-top">
                  <span className="mdash-stat-ico">
                    <DashPurpleBotCircleIcon />
                  </span>
                  <div className="mdash-stat-head-copy">
                    <span className="mdash-stat-label">AI Replies</span>
                    <strong className="mdash-stat-val">{statsRange === '7d' ? '92' : '384'}</strong>
                  </div>
                </div>
                <div className="mdash-stat-bot">
                  <span className="mdash-stat-up">↑ 20%</span>
                  <svg className="mdash-mini-spark" viewBox="0 0 60 22" fill="none" aria-hidden="true">
                    <path d="M2 20 C 14 17, 22 12, 32 14 C 42 15, 48 5, 58 4 L 58 22 L 2 22 Z" fill="#8b5cf6" fillOpacity="0.24" />
                    <path d="M2 20 C 14 17, 22 12, 32 14 C 42 15, 48 5, 58 4" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
              </article>

              <article className="mdash-stat-mini mdash-stat-mini--orange">
                <div className="mdash-stat-top">
                  <span className="mdash-stat-ico">
                    <DashOrangeGroupsCircleIcon />
                  </span>
                  <div className="mdash-stat-head-copy">
                    <span className="mdash-stat-label">Active Groups</span>
                    <strong className="mdash-stat-val">12</strong>
                  </div>
                </div>
                <div className="mdash-stat-bot">
                  <span className="mdash-stat-up">↑ 8%</span>
                  <svg className="mdash-mini-spark" viewBox="0 0 60 22" fill="none" aria-hidden="true">
                    <path d="M2 20 C 14 18, 22 12, 34 14 C 44 15, 48 7, 58 5 L 58 22 L 2 22 Z" fill="#f59e0b" fillOpacity="0.24" />
                    <path d="M2 20 C 14 18, 22 12, 34 14 C 44 15, 48 7, 58 5" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
              </article>
            </div>
          </section>
        </main>

        {/* Mobile Bottom Tab Bar (Home, Features, About, Support) */}
        <nav className="mdash-bottom-nav" aria-label="Mobile navigation">
          <button
            type="button"
            className={`mdash-tab ${mobileTab === 'home' ? 'mdash-tab--active' : ''}`}
            onClick={() => setMobileTab('home')}
          >
            <HomeNavIcon />
            <span>Home</span>
          </button>
          <button
            type="button"
            className={`mdash-tab ${mobileTab === 'features' ? 'mdash-tab--active' : ''}`}
            onClick={() => setMobileTab('features')}
          >
            <StarNavIcon />
            <span>Features</span>
          </button>
          <button
            type="button"
            className={`mdash-tab ${mobileTab === 'about' ? 'mdash-tab--active' : ''}`}
            onClick={() => setMobileTab('about')}
          >
            <InfoNavIcon />
            <span>About</span>
          </button>
          <button
            type="button"
            className={`mdash-tab ${mobileTab === 'support' ? 'mdash-tab--active' : ''}`}
            onClick={() => setMobileTab('support')}
          >
            <SupportNavIcon />
            <span>Support</span>
          </button>
        </nav>
      </div>
    </>
  )
}
