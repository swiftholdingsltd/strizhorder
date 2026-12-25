import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { formatUGX } from '../data/mockData'
import { StrizhLogoMark, LockIcon, MailIcon, SignInArrowIcon } from './Icons'
import {
  BellIcon,
  ClockKpiIcon,
  CrownIcon,
  InvoiceIcon,
  MenuIcon,
  NavCustomersIcon,
  NavDashboardIcon,
  NavPaymentsIcon,
  NavReportsIcon,
  NavSettingsIcon,
  SearchIcon,
  UserIcon,
} from './DashboardIcons'
import {
  superadminApi,
  type AdminAuditLogRow,
  type AdminBusinessRow,
  type AdminPaymentRow,
  type AdminProfile,
  type AdminRevenueReport,
  type AdminSupportTicket,
  type AdminTempGrantRow,
  type AdminUserRow,
  type PlatformSettingsData,
  type SuperadminOverview,
} from '../lib/superadminApi'
import {
  computeRemainingSeconds,
  formatKampalaDateTime,
  formatRemainingDuration,
  type DbSubscriptionPlan,
} from '../lib/tempAccessPolicy'

type SuperadminSection =
  | 'overview'
  | 'businesses'
  | 'users'
  | 'payments'
  | 'temp-access'
  | 'plans'
  | 'revenue'
  | 'audit'
  | 'support'
  | 'settings'

type SuperadminDashboardProps = {
  user: User | null
  onSignOut: () => void
  onExitToApp: () => void
}

function formatRelativeShort(iso: string | null | undefined): string {
  if (!iso) return '—'
  const diffMin = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000))
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const hrs = Math.floor(diffMin / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

export function SuperadminDashboard({ user, onSignOut, onExitToApp }: SuperadminDashboardProps) {
  const [section, setSection] = useState<SuperadminSection>('overview')
  const [darkMode, setDarkMode] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Auth gate state
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null)
  const [authError, setAuthError] = useState('')
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)

  // Toast + server clock sync
  const [toast, setToast] = useState('')
  const [serverOffsetMs, setServerOffsetMs] = useState(0)
  const [nowTickMs, setNowTickMs] = useState(() => Date.now())

  // Data per module
  const [loading, setLoading] = useState(false)
  const [dataError, setDataError] = useState('')
  const [overviewDays, setOverviewDays] = useState<number>(30)
  const [overview, setOverview] = useState<SuperadminOverview | null>(null)

  const [bizSearch, setBizSearch] = useState('')
  const [bizStatusFilter, setBizStatusFilter] = useState('all')
  const [bizPlanFilter, setBizPlanFilter] = useState('all')
  const [businesses, setBusinesses] = useState<AdminBusinessRow[]>([])
  const [inspectBiz, setInspectBiz] = useState<Awaited<ReturnType<typeof superadminApi.getBusinessDetail>> | null>(null)

  const [userSearch, setUserSearch] = useState('')
  const [users, setUsers] = useState<AdminUserRow[]>([])

  const [payStatusFilter, setPayStatusFilter] = useState('all')
  const [paySearch, setPaySearch] = useState('')
  const [payments, setPayments] = useState<AdminPaymentRow[]>([])

  const [grantStatusFilter, setGrantStatusFilter] = useState('all')
  const [grantSearch, setGrantSearch] = useState('')
  const [grants, setGrants] = useState<AdminTempGrantRow[]>([])

  const [plans, setPlans] = useState<DbSubscriptionPlan[]>([])
  const [subscriptions, setSubscriptions] = useState<Array<Record<string, unknown>>>([])
  const [editingPlan, setEditingPlan] = useState<Record<string, unknown> | null>(null)

  const [revFrom, setRevFrom] = useState(() => {
    const d = new Date(Date.now() - 30 * 86400_000)
    return d.toISOString().slice(0, 10)
  })
  const [revTo, setRevTo] = useState(() => new Date().toISOString().slice(0, 10))
  const [revenue, setRevenue] = useState<AdminRevenueReport | null>(null)

  const [auditActionFilter, setAuditActionFilter] = useState('all')
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRow[]>([])

  const [ticketFilter, setTicketFilter] = useState('all')
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([])
  const [activeTicketId, setActiveTicketId] = useState<string | null>(null)
  const [replyBody, setReplyBody] = useState('')
  const [replyInternal, setReplyInternal] = useState(false)
  const [replyStatus, setReplyStatus] = useState('in_progress')

  const [settings, setSettings] = useState<PlatformSettingsData | null>(null)
  const [savingSettings, setSavingSettings] = useState(false)

  // Action confirmation modal (Approve / Reject / Request Info / Revoke / Suspend)
  const [confirmModal, setConfirmModal] = useState<{
    type: 'approve' | 'reject' | 'info' | 'revoke' | 'suspend' | 'restore'
    id: string
    title: string
    subtitle: string
    notifyEmail?: string
    requireReason: boolean
    placeholder: string
  } | null>(null)
  const [actionReason, setActionReason] = useState('')
  const [actionBusy, setActionBusy] = useState(false)

  function notify(msg: string) {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 4200)
  }

  // Server-synced countdown tick
  useEffect(() => {
    const t = window.setInterval(() => setNowTickMs(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])

  // Backend admin authorization check on every user change
  useEffect(() => {
    let active = true
    async function verify() {
      if (!user) {
        setAdminProfile(null)
        setCheckingAuth(false)
        setAuthError('')
        return
      }
      setCheckingAuth(true)
      setAuthError('')
      try {
        const res = await superadminApi.verifySession()
        if (!active) return
        if (res.authorized && res.admin) {
          setAdminProfile(res.admin)
        } else {
          setAdminProfile(null)
          setAuthError(res.reason || 'Your account does not have STRIZH Platform Administrator access.')
        }
      } catch (err) {
        if (!active) return
        setAdminProfile(null)
        setAuthError(err instanceof Error ? err.message : 'Superadmin verification failed.')
      } finally {
        if (active) setCheckingAuth(false)
      }
    }
    verify()
    return () => {
      active = false
    }
  }, [user])

  // Load current section data from live DB
  async function loadCurrentSection(targetSection = section) {
    if (!adminProfile) return
    setLoading(true)
    setDataError('')
    try {
      if (targetSection === 'overview') {
        const data = await superadminApi.getOverview(overviewDays)
        setOverview(data)
        const srvMs = Date.parse(data.server_now)
        if (Number.isFinite(srvMs)) setServerOffsetMs(srvMs - Date.now())
      } else if (targetSection === 'businesses') {
        const data = await superadminApi.listBusinesses(bizSearch, bizStatusFilter, bizPlanFilter)
        setBusinesses(data.businesses)
      } else if (targetSection === 'users') {
        const data = await superadminApi.listUsers(userSearch)
        setUsers(data.users)
      } else if (targetSection === 'payments') {
        const data = await superadminApi.listPayments(payStatusFilter, paySearch)
        setPayments(data.payments)
        const srvMs = Date.parse(data.server_now)
        if (Number.isFinite(srvMs)) setServerOffsetMs(srvMs - Date.now())
      } else if (targetSection === 'temp-access') {
        const data = await superadminApi.listTempGrants(grantStatusFilter, grantSearch)
        setGrants(data.grants)
        const srvMs = Date.parse(data.server_now)
        if (Number.isFinite(srvMs)) setServerOffsetMs(srvMs - Date.now())
      } else if (targetSection === 'plans') {
        const data = await superadminApi.listPlansAndSubs()
        setPlans(data.plans)
        setSubscriptions(data.subscriptions)
      } else if (targetSection === 'revenue') {
        const data = await superadminApi.getRevenueReport(revFrom, revTo)
        setRevenue(data)
      } else if (targetSection === 'audit') {
        const data = await superadminApi.listAuditLogs(auditActionFilter, 150)
        setAuditLogs(data.logs)
      } else if (targetSection === 'support') {
        const data = await superadminApi.listSupportTickets(ticketFilter)
        setTickets(data.tickets)
        if (!activeTicketId && data.tickets.length > 0) {
          setActiveTicketId(data.tickets[0].id)
          setReplyStatus(data.tickets[0].status)
        }
      } else if (targetSection === 'settings') {
        const data = await superadminApi.getPlatformSettings()
        setSettings(data)
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load Superadmin data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (adminProfile) {
      loadCurrentSection(section)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminProfile, section, overviewDays, bizStatusFilter, bizPlanFilter, payStatusFilter, grantStatusFilter, auditActionFilter, ticketFilter])

  async function handleAdminSignIn(e: FormEvent) {
    e.preventDefault()
    if (!supabase) {
      setAuthError('Supabase client is not configured.')
      return
    }
    setLoginBusy(true)
    setAuthError('')
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      })
      if (error) throw error
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid administrator credentials.')
    } finally {
      setLoginBusy(false)
    }
  }

  async function executeConfirmedAction(e: FormEvent) {
    e.preventDefault()
    if (!confirmModal) return
    if (confirmModal.requireReason && actionReason.trim().length < 3) {
      notify('Please enter a clear reason (at least 3 characters).')
      return
    }
    setActionBusy(true)
    try {
      if (confirmModal.type === 'approve') {
        const res = await superadminApi.approvePayment(confirmModal.id, actionReason.trim() || undefined, confirmModal.notifyEmail)
        notify(`Payment verified & approved! Full paid subscription active until ${formatKampalaDateTime(res.subscription_expires_at)}.`)
      } else if (confirmModal.type === 'reject') {
        await superadminApi.rejectPayment(confirmModal.id, actionReason.trim(), confirmModal.notifyEmail)
        notify('Payment rejected and any active temporary access revoked immediately.')
      } else if (confirmModal.type === 'info') {
        await superadminApi.requestPaymentInfo(confirmModal.id, actionReason.trim())
        notify('Additional payment verification details requested from business.')
      } else if (confirmModal.type === 'revoke') {
        await superadminApi.revokeTempGrant(confirmModal.id, actionReason.trim())
        notify('Temporary access grant revoked immediately.')
      } else if (confirmModal.type === 'suspend') {
        await superadminApi.setBusinessStatus(confirmModal.id, 'suspended', actionReason.trim())
        notify('Business workspace suspended (all historical data preserved).')
      } else if (confirmModal.type === 'restore') {
        await superadminApi.setBusinessStatus(confirmModal.id, 'active', actionReason.trim() || 'Restored by administrator')
        notify('Business workspace restored to Active.')
      }
      setConfirmModal(null)
      setActionReason('')
      await loadCurrentSection(section)
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleSavePlan(e: FormEvent) {
    e.preventDefault()
    if (!editingPlan) return
    setActionBusy(true)
    try {
      const featuresRaw = typeof editingPlan.featuresText === 'string'
        ? editingPlan.featuresText.split('\n').map((s) => s.trim()).filter(Boolean)
        : Array.isArray(editingPlan.features) ? editingPlan.features : []
      await superadminApi.upsertPlan({ ...editingPlan, features: featuresRaw })
      notify('Subscription plan saved and audited.')
      setEditingPlan(null)
      await loadCurrentSection('plans')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save plan.')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleSendTicketReply(e: FormEvent) {
    e.preventDefault()
    if (!activeTicketId) return
    setActionBusy(true)
    try {
      await superadminApi.replySupportTicket(activeTicketId, replyBody.trim(), replyInternal, replyStatus)
      setReplyBody('')
      notify(replyInternal ? 'Internal admin note saved (hidden from customer).' : 'Reply sent to business owner.')
      await loadCurrentSection('support')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update ticket.')
    } finally {
      setActionBusy(false)
    }
  }

  async function handleSavePlatformSettings(e: FormEvent) {
    e.preventDefault()
    if (!settings) return
    setSavingSettings(true)
    try {
      const updated = await superadminApi.updatePlatformSettings(settings)
      setSettings(updated)
      notify('Platform settings saved and logged.')
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save settings.')
    } finally {
      setSavingSettings(false)
    }
  }

  const syncedNowMs = nowTickMs + serverOffsetMs
  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === activeTicketId) ?? tickets[0] ?? null,
    [tickets, activeTicketId],
  )

  // ============================================================================
  // DEDICATED SUPERADMIN ACCESS GATE (No Self-Registration!)
  // ============================================================================
  if (checkingAuth) {
    return (
      <main className="sa-gate-shell">
        <div className="sa-gate-card">
          <StrizhLogoMark className="sa-gate-logo" />
          <h1>Verifying Administrator Session…</h1>
          <p>Checking platform administrator privileges against backend RBAC.</p>
        </div>
      </main>
    )
  }

  if (!user || !adminProfile) {
    return (
      <main className="sa-gate-shell">
        <div className="sa-gate-card">
          <div className="sa-gate-brand">
            <StrizhLogoMark className="sa-gate-logo" />
            <div>
              <span className="sa-gate-badge">STRIZH PLATFORM CONTROL</span>
              <h1>Superadmin Sign In</h1>
            </div>
          </div>

          <p className="sa-gate-sub">
            Restricted to explicitly authorized STRIZH platform administrators. All access attempts are audited.
          </p>

          {user && authError ? (
            <div className="sa-denied-box">
              <strong>403 — Unauthorized Access Blocked</strong>
              <p>{authError}</p>
              <p style={{ fontSize: '0.82rem', opacity: 0.85 }}>
                Signed in as: <code>{user.email}</code>. Self-registration as a platform administrator is disabled.
              </p>
              <div className="sa-denied-actions">
                <button type="button" className="dash-outline-btn" onClick={onExitToApp}>
                  Return to Business App
                </button>
                <button type="button" className="dash-navy-btn" onClick={onSignOut}>
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <form className="auth-form" onSubmit={handleAdminSignIn}>
              <label className="input-wrap">
                <span className="field-icon"><MailIcon /></span>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="Administrator Email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                />
              </label>

              <label className="input-wrap">
                <span className="field-icon"><LockIcon /></span>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Administrator Password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              </label>

              {authError && (
                <p className="auth-notice" style={{ color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2' }}>
                  {authError}
                </p>
              )}

              <button type="submit" className="primary-button" disabled={loginBusy}>
                <SignInArrowIcon className="submit-icon" />
                <span>{loginBusy ? 'Verifying…' : 'Sign In to Control Centre'}</span>
              </button>

              <button type="button" className="dash-outline-btn full-width-btn" onClick={onExitToApp}>
                Back to Business Sign In
              </button>
            </form>
          )}
        </div>
      </main>
    )
  }

  // ============================================================================
  // AUTHORIZED SUPERADMIN SHELL (10 OPERATIONAL MODULES)
  // ============================================================================
  const navItems: Array<{ key: SuperadminSection; label: string; icon: React.ReactNode; badge?: number }> = [
    { key: 'overview', label: 'Overview', icon: <NavDashboardIcon /> },
    { key: 'businesses', label: 'Businesses', icon: <UserIcon /> },
    { key: 'users', label: 'Users & Accounts', icon: <NavCustomersIcon /> },
    { key: 'payments', label: 'Payments & Verification', icon: <NavPaymentsIcon />, badge: overview?.metrics.pending_payments },
    { key: 'temp-access', label: 'Temporary Access', icon: <ClockKpiIcon />, badge: overview?.metrics.active_temp_grants },
    { key: 'plans', label: 'Plans & Subscriptions', icon: <CrownIcon /> },
    { key: 'revenue', label: 'Revenue & Reports', icon: <NavReportsIcon /> },
    { key: 'audit', label: 'Audit Logs & Security', icon: <InvoiceIcon /> },
    { key: 'support', label: 'Support Centre', icon: <BellIcon />, badge: overview?.metrics.open_tickets },
    { key: 'settings', label: 'Platform Settings', icon: <NavSettingsIcon /> },
  ]

  const headerMeta: Record<SuperadminSection, { title: string; subtitle: string }> = {
    overview: { title: 'Superadmin Dashboard', subtitle: 'Platform overview and management' },
    businesses: { title: 'Business Directory', subtitle: 'Inspect, verify, suspend, and restore registered businesses' },
    users: { title: 'Users & Accounts', subtitle: 'Platform user directory and workspace memberships' },
    payments: { title: 'Payment Verification Centre', subtitle: 'Verify manual subscription payments and manage paid activations' },
    'temp-access': { title: 'Temporary Access Management', subtitle: '48-hour verification grants • Max 5/month (Africa/Kampala)' },
    plans: { title: 'Plans & Subscriptions', subtitle: 'Manage plan pricing, limits, grandfathering rules & active subscriptions' },
    revenue: { title: 'Revenue & Reports', subtitle: 'Verified UGX subscription revenue and financial breakdown' },
    audit: { title: 'Audit Logs & Security', subtitle: 'Immutable append-only log of all administrative and system events' },
    support: { title: 'Support Centre', subtitle: 'Manage business support tickets and private internal notes' },
    settings: { title: 'Platform Settings', subtitle: 'Global STRIZH Orders policies, payment instructions & maintenance mode' },
  }

  const totalPlanSubs = (overview?.plan_breakdown ?? []).reduce((acc, p) => acc + p.count, 0)
  const adminInitials = adminProfile.full_name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'SA'

  return (
    <div className={`sa-shell ${darkMode ? 'sa-shell--dark' : ''} ${sidebarCollapsed ? 'sa-shell--collapsed' : ''} ${sidebarOpen ? 'sa-shell--mobile-open' : ''}`}>
      <div className="dash-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />

      {/* LEFT SIDEBAR */}
      <aside className="sa-sidebar" aria-label="Superadmin Navigation">
        <div className="dash-sidebar-brand">
          <StrizhLogoMark className="dash-brand-logo" />
          <div className="dash-brand-text">
            <span className="dash-brand-top">STRIZH</span>
            <span className="dash-brand-bottom">Orders</span>
          </div>
        </div>

        <div className="sa-role-card">
          <span className="sa-role-crown"><CrownIcon /></span>
          <div className="sa-role-copy">
            <strong>{adminProfile.role === 'superadmin' ? 'Superadmin' : adminProfile.role}</strong>
            <span>Platform Administrator</span>
          </div>
        </div>

        <nav className="dash-nav">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`dash-nav-item ${section === item.key ? 'dash-nav-item--active' : ''}`}
              onClick={() => {
                setSection(item.key)
                setSidebarOpen(false)
              }}
            >
              <span className="dash-nav-icon">{item.icon}</span>
              <span className="dash-nav-label">{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="sa-nav-badge">{item.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sa-sidebar-version">
          <span className="sa-ver-dot" />
          <div>
            <strong>STRIZH Orders v1.0.0</strong>
            <span>Manage. Track. Grow.</span>
          </div>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <div className="sa-main">
        <header className="sa-topbar">
          <div className="sa-topbar-left">
            <button
              type="button"
              className="dash-icon-btn"
              aria-label="Toggle sidebar"
              onClick={() => {
                if (window.innerWidth <= 960) setSidebarOpen((o) => !o)
                else setSidebarCollapsed((c) => !c)
              }}
            >
              <MenuIcon />
            </button>
            <div>
              <h1>{headerMeta[section].title}</h1>
              <p>{headerMeta[section].subtitle}</p>
            </div>
          </div>

          <div className="sa-topbar-right">
            <button type="button" className="dash-outline-btn btn-sm" onClick={() => setDarkMode((d) => !d)}>
              {darkMode ? '☀ Light' : '☾ Dark'}
            </button>
            <button type="button" className="dash-outline-btn btn-sm" onClick={() => loadCurrentSection(section)} disabled={loading}>
              {loading ? 'Loading…' : 'Refresh'}
            </button>
            <button
              type="button"
              className="dash-icon-btn dash-bell-btn"
              aria-label="Pending verifications"
              onClick={() => setSection('payments')}
            >
              <BellIcon />
              {(overview?.metrics.pending_payments ?? 0) > 0 && (
                <span className="dash-bell-count">{overview?.metrics.pending_payments}</span>
              )}
            </button>
            <div className="sa-admin-chip">
              <span className="dash-avatar-btn">{adminInitials}</span>
              <div className="sa-admin-meta">
                <strong>{adminProfile.full_name}</strong>
                <span>● Online</span>
              </div>
            </div>
            <button type="button" className="dash-outline-btn btn-sm" onClick={onSignOut}>
              Sign Out
            </button>
          </div>
        </header>

        <main className="sa-content">
          {toast && <div className="dash-toast" role="status">{toast}</div>}
          {dataError && (
            <div className="billing-alert billing-alert--danger" role="alert">
              <strong>Error:</strong> {dataError}
              <button type="button" className="dash-outline-btn btn-sm" onClick={() => loadCurrentSection(section)}>Retry</button>
            </div>
          )}

          {/* ==================== 1. OVERVIEW ==================== */}
          {section === 'overview' && (
            <div className="sa-stack">
              {/* 4 Colored KPI Cards matching uploaded Superadmin design */}
              <div className="sa-kpi-grid">
                <article className="sa-kpi-card sa-kpi-card--navy" onClick={() => setSection('businesses')}>
                  <div className="sa-kpi-icon"><UserIcon /></div>
                  <div className="sa-kpi-body">
                    <span>Total Businesses</span>
                    <strong>{overview?.metrics.total_businesses ?? 0}</strong>
                    <small>{overview?.metrics.active_businesses ?? 0} active • {overview?.metrics.suspended_businesses ?? 0} suspended</small>
                  </div>
                </article>

                <article className="sa-kpi-card sa-kpi-card--green" onClick={() => setSection('plans')}>
                  <div className="sa-kpi-icon"><NavCustomersIcon /></div>
                  <div className="sa-kpi-body">
                    <span>Active Subscriptions</span>
                    <strong>{overview?.metrics.active_subscriptions ?? 0}</strong>
                    <small>{overview?.metrics.starter_plan_businesses ?? 0} Starter • {overview?.metrics.business_plan_businesses ?? 0} Business</small>
                  </div>
                </article>

                <article className="sa-kpi-card sa-kpi-card--amber" onClick={() => setSection('payments')}>
                  <div className="sa-kpi-icon"><NavPaymentsIcon /></div>
                  <div className="sa-kpi-body">
                    <span>Pending Payments</span>
                    <strong>{overview?.metrics.pending_payments ?? 0}</strong>
                    <small>{overview?.metrics.verified_payments ?? 0} verified • {overview?.metrics.rejected_payments ?? 0} rejected</small>
                  </div>
                </article>

                <article className="sa-kpi-card sa-kpi-card--teal" onClick={() => setSection('temp-access')}>
                  <div className="sa-kpi-icon"><ClockKpiIcon /></div>
                  <div className="sa-kpi-body">
                    <span>Active Temporary Access</span>
                    <strong>{overview?.metrics.active_temp_grants ?? 0}</strong>
                    <small>{overview?.metrics.expired_temp_grants ?? 0} expired • {overview?.metrics.total_users ?? 0} users</small>
                  </div>
                </article>
              </div>

              {/* Row 2: Platform Growth Chart + Subscription Plans Donut */}
              <div className="sa-row-2">
                <section className="sa-card">
                  <div className="dash-card-head">
                    <h2>Platform Growth</h2>
                    <div className="mobile-chip-row">
                      {([7, 30, 90, 365] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          className={`mobile-chip ${overviewDays === d ? 'mobile-chip--blue' : ''}`}
                          onClick={() => setOverviewDays(d)}
                        >
                          {d === 365 ? '1Y' : `${d}D`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sa-growth-legend">
                    <span><i style={{ background: '#1468eb' }} /> Businesses</span>
                    <span><i style={{ background: '#13b868' }} /> Paid Subscriptions</span>
                    <span><i style={{ background: '#ea8c0a' }} /> Verified Revenue ({formatUGX(overview?.metrics.monthly_verified_revenue_ugx ?? 0)} this month)</span>
                  </div>

                  <div className="sa-growth-bars">
                    {(overview?.growth ?? []).map((pt) => {
                      const maxBiz = Math.max(1, ...(overview?.growth ?? []).map((g) => g.businesses))
                      const hPct = Math.max(8, Math.round((pt.businesses / maxBiz) * 100))
                      return (
                        <div className="sa-gb-col" key={pt.bucket_date} title={`${pt.label}: ${pt.businesses} businesses, ${pt.subscriptions} paid subs, ${formatUGX(pt.revenue_ugx)}`}>
                          <div className="sa-gb-track">
                            <div className="sa-gb-fill" style={{ height: `${hPct}%` }} />
                          </div>
                          <span>{pt.label}</span>
                        </div>
                      )
                    })}
                    {(overview?.growth ?? []).length === 0 && <p className="empty-inline-note">No growth data points yet.</p>}
                  </div>
                </section>

                <section className="sa-card">
                  <div className="dash-card-head">
                    <h2>Subscription Plans</h2>
                    <span className="td-muted">{totalPlanSubs} total</span>
                  </div>
                  <div className="sa-plan-donut-wrap">
                    <div className="sa-donut-center">
                      <strong>{totalPlanSubs}</strong>
                      <span>Total</span>
                    </div>
                    <div className="sa-donut-legend">
                      {(overview?.plan_breakdown ?? []).map((p, idx) => {
                        const pct = totalPlanSubs > 0 ? ((p.count / totalPlanSubs) * 100).toFixed(1) : '0.0'
                        const colors = ['#1468eb', '#13b868', '#ea8c0a', '#7c3aed']
                        return (
                          <div className="sa-dl-row" key={p.code}>
                            <span className="sa-dl-dot" style={{ background: colors[idx % colors.length] }} />
                            <div>
                              <strong>{p.name}</strong>
                              <span>{pct}% ({p.count})</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </section>
              </div>

              {/* Row 3: Recent Businesses + Pending Payments + Temporary Access */}
              <div className="sa-row-3">
                <section className="sa-card sa-card--table">
                  <div className="dash-card-head">
                    <h2>Recent Businesses</h2>
                    <button type="button" className="dash-link-btn" onClick={() => setSection('businesses')}>View All →</button>
                  </div>
                  <div className="dash-table-scroll">
                    <table className="dash-table">
                      <thead>
                        <tr><th>Business</th><th>Plan</th><th>Status</th><th>Joined</th></tr>
                      </thead>
                      <tbody>
                        {(overview?.recent_businesses ?? []).map((b) => (
                          <tr key={b.id} onClick={() => setSection('businesses')}>
                            <td className="td-strong">{b.name}<div className="td-sub-sku">{b.owner || 'Owner'}</div></td>
                            <td><span className="status-badge status-badge--processing">{b.plan_code}</span></td>
                            <td>
                              <span className={`status-badge ${b.status === 'active' ? 'status-badge--delivered' : 'status-badge--cancelled'}`}>
                                {b.status}
                              </span>
                            </td>
                            <td className="td-muted">{formatRelativeShort(b.created_at)}</td>
                          </tr>
                        ))}
                        {(overview?.recent_businesses ?? []).length === 0 && (
                          <tr><td colSpan={4} className="td-empty">No businesses registered yet.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="sa-card sa-card--table">
                  <div className="dash-card-head">
                    <h2>Pending Payments</h2>
                    <button type="button" className="dash-link-btn" onClick={() => setSection('payments')}>View All →</button>
                  </div>
                  <div className="dash-table-scroll">
                    <table className="dash-table">
                      <thead>
                        <tr><th>Business</th><th>Plan</th><th>Amount</th><th>Submitted</th></tr>
                      </thead>
                      <tbody>
                        {(overview?.pending_payments ?? []).map((p) => (
                          <tr key={p.id} onClick={() => setSection('payments')}>
                            <td className="td-strong">{p.business_name}<div className="td-sub-sku">{p.reference}</div></td>
                            <td><span className="status-badge status-badge--processing">{p.plan_code}</span></td>
                            <td className="td-strong">{formatUGX(p.amount_ugx)}</td>
                            <td className="td-muted">{formatRelativeShort(p.submitted_at)}</td>
                          </tr>
                        ))}
                        {(overview?.pending_payments ?? []).length === 0 && (
                          <tr><td colSpan={4} className="td-empty">No pending payments awaiting verification.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="sa-card sa-card--table">
                  <div className="dash-card-head">
                    <h2>Temporary Access</h2>
                    <button type="button" className="dash-link-btn" onClick={() => setSection('temp-access')}>View All →</button>
                  </div>
                  <div className="dash-table-scroll">
                    <table className="dash-table">
                      <thead>
                        <tr><th>Business</th><th>Plan</th><th>Remaining</th><th>Used</th></tr>
                      </thead>
                      <tbody>
                        {(overview?.active_temp_grants ?? []).map((g) => (
                          <tr key={g.id} onClick={() => setSection('temp-access')}>
                            <td className="td-strong">{g.business_name}</td>
                            <td><span className="status-badge status-badge--processing">{g.plan_name}</span></td>
                            <td className="td-strong">{formatRemainingDuration(computeRemainingSeconds(g.expires_at, syncedNowMs))}</td>
                            <td><span className={`status-badge ${g.monthly_used >= 5 ? 'status-badge--cancelled' : 'status-badge--pending'}`}>{g.monthly_used}/5</span></td>
                          </tr>
                        ))}
                        {(overview?.active_temp_grants ?? []).length === 0 && (
                          <tr><td colSpan={4} className="td-empty">No active 48h temporary access grants.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>

              {/* Row 4: Platform Activity + Growing Together Summary */}
              <div className="sa-row-2">
                <section className="sa-card">
                  <div className="dash-card-head">
                    <h2>Platform Activity</h2>
                    <button type="button" className="dash-link-btn" onClick={() => setSection('audit')}>View All →</button>
                  </div>
                  <div className="sa-activity-list">
                    {(overview?.recent_activity ?? []).map((a) => (
                      <div className="sa-activity-row" key={a.id}>
                        <span className="sa-act-time">{formatRelativeShort(a.created_at)}</span>
                        <span className="sa-act-text">
                          <strong>{a.action.replace(/_/g, ' ')}</strong>
                          {a.business_name ? ` — ${a.business_name}` : ''}
                          {a.reason ? ` (${a.reason})` : ''}
                        </span>
                        <span className={`status-badge ${a.outcome === 'success' ? 'status-badge--delivered' : 'status-badge--cancelled'}`}>
                          {a.outcome}
                        </span>
                      </div>
                    ))}
                    {(overview?.recent_activity ?? []).length === 0 && (
                      <p className="empty-inline-note">No audit activity recorded yet.</p>
                    )}
                  </div>
                </section>

                <section className="sa-hero-banner">
                  <div className="sa-hero-top">
                    <CrownIcon />
                    <div>
                      <h2>STRIZH Orders — Live Platform Health</h2>
                      <p>Real-time SaaS telemetry across businesses, verified UGX revenue, and 48h temporary access compliance.</p>
                    </div>
                  </div>
                  <div className="sa-hero-stats">
                    <div>
                      <strong>{overview?.metrics.total_businesses ?? 0}</strong>
                      <span>Businesses</span>
                    </div>
                    <div>
                      <strong>{overview?.metrics.total_orders ?? 0}</strong>
                      <span>Customer Orders</span>
                    </div>
                    <div>
                      <strong>{formatUGX(overview?.metrics.total_verified_revenue_ugx ?? 0)}</strong>
                      <span>Verified Revenue</span>
                    </div>
                    <button type="button" className="sa-hero-btn" onClick={() => setSection('revenue')}>
                      View Reports →
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ==================== 2. BUSINESS MANAGEMENT ==================== */}
          {section === 'businesses' && (
            <div className="sa-stack">
              <div className="sa-card sa-card--table">
                <div className="dash-filter-bar">
                  <label className="dash-search-wrap">
                    <SearchIcon />
                    <input
                      type="text"
                      placeholder="Search business name, owner, email, or ID..."
                      value={bizSearch}
                      onChange={(e) => setBizSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loadCurrentSection('businesses')}
                    />
                  </label>
                  <select className="dash-select" value={bizStatusFilter} onChange={(e) => setBizStatusFilter(e.target.value)}>
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                  <select className="dash-select" value={bizPlanFilter} onChange={(e) => setBizPlanFilter(e.target.value)}>
                    <option value="all">All Plans</option>
                    <option value="free">Free</option>
                    <option value="starter">Starter</option>
                    <option value="business">Business</option>
                  </select>
                  <button type="button" className="dash-blue-btn btn-sm" onClick={() => loadCurrentSection('businesses')}>Search</button>
                </div>

                <div className="dash-table-scroll">
                  <table className="dash-table">
                    <thead>
                      <tr>
                        <th>Business &amp; ID</th>
                        <th>Owner</th>
                        <th>Plan</th>
                        <th>Account Status</th>
                        <th>Orders / Cust</th>
                        <th>Last Activity</th>
                        <th className="th-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {businesses.map((b) => (
                        <tr key={b.id}>
                          <td className="td-strong">
                            {b.name}
                            <div className="td-sub-sku">{b.id.slice(0, 8)}… • {formatKampalaDateTime(b.created_at)}</div>
                          </td>
                          <td>{b.owner_full_name || 'Owner'}<div className="td-sub-sku">{b.email}</div></td>
                          <td>
                            <span className="status-badge status-badge--processing">{b.plan_name}</span>
                            {b.has_active_temp_grant && <div className="td-sub-sku" style={{ color: '#0c8899' }}>48h Temp Active</div>}
                          </td>
                          <td>
                            <span className={`status-badge ${b.account_status === 'active' ? 'status-badge--delivered' : 'status-badge--cancelled'}`}>
                              {b.account_status}
                            </span>
                          </td>
                          <td>{b.order_count} / {b.customer_count}</td>
                          <td className="td-muted">{formatRelativeShort(b.last_activity_at)}</td>
                          <td className="td-right">
                            <div className="table-icon-actions">
                              <button
                                type="button"
                                className="dash-outline-btn btn-sm"
                                onClick={async () => {
                                  try {
                                    const detail = await superadminApi.getBusinessDetail(b.id)
                                    setInspectBiz(detail)
                                  } catch (err) {
                                    notify(err instanceof Error ? err.message : 'Unable to inspect business.')
                                  }
                                }}
                              >
                                Inspect
                              </button>
                              {b.account_status === 'active' ? (
                                <button
                                  type="button"
                                  className="dash-outline-btn btn-sm"
                                  style={{ color: '#dc2626', borderColor: '#fecaca' }}
                                  onClick={() => {
                                    setActionReason('')
                                    setConfirmModal({
                                      type: 'suspend',
                                      id: b.id,
                                      title: `Suspend ${b.name}`,
                                      subtitle: 'Suspension blocks workspace activity without deleting any orders, customers, or payment history.',
                                      requireReason: true,
                                      placeholder: 'Required reason for suspension...',
                                    })
                                  }}
                                >
                                  Suspend
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="dash-blue-btn btn-sm"
                                  onClick={() => {
                                    setActionReason('')
                                    setConfirmModal({
                                      type: 'restore',
                                      id: b.id,
                                      title: `Restore ${b.name}`,
                                      subtitle: 'Restore this workspace back to active status.',
                                      requireReason: false,
                                      placeholder: 'Optional restoration note...',
                                    })
                                  }}
                                >
                                  Restore
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {businesses.length === 0 && <tr><td colSpan={7} className="td-empty">No matching businesses found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 3. USERS & ACCOUNTS ==================== */}
          {section === 'users' && (
            <div className="sa-card sa-card--table">
              <div className="dash-filter-bar">
                <label className="dash-search-wrap">
                  <SearchIcon />
                  <input
                    type="text"
                    placeholder="Search users by name, email, or phone..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && loadCurrentSection('users')}
                  />
                </label>
                <button type="button" className="dash-blue-btn btn-sm" onClick={() => loadCurrentSection('users')}>Search</button>
              </div>
              <div className="dash-table-scroll">
                <table className="dash-table">
                  <thead>
                    <tr><th>User</th><th>Role</th><th>Workspaces</th><th>Verified</th><th>Status</th><th>Registered</th><th>Last Login</th></tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="td-strong">{u.full_name}<div className="td-sub-sku">{u.email || u.phone || u.id.slice(0, 8)}</div></td>
                        <td><span className="status-badge status-badge--processing">{u.primary_role}</span></td>
                        <td>{u.businesses.length > 0 ? u.businesses.map((b) => b.business_name).join(', ') : '—'}</td>
                        <td><span className={`status-badge ${u.is_verified ? 'status-badge--delivered' : 'status-badge--pending'}`}>{u.is_verified ? 'Verified' : 'Unverified'}</span></td>
                        <td><span className={`status-badge ${u.account_status === 'active' ? 'status-badge--delivered' : 'status-badge--cancelled'}`}>{u.account_status}</span></td>
                        <td className="td-muted">{formatKampalaDateTime(u.created_at)}</td>
                        <td className="td-muted">{formatKampalaDateTime(u.last_sign_in_at)}</td>
                      </tr>
                    ))}
                    {users.length === 0 && <tr><td colSpan={7} className="td-empty">No users found.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 4. PAYMENT VERIFICATION CENTRE ==================== */}
          {section === 'payments' && (
            <div className="sa-card sa-card--table">
              <div className="dash-filter-bar">
                <label className="dash-search-wrap">
                  <SearchIcon />
                  <input
                    type="text"
                    placeholder="Search business, owner, transaction reference..."
                    value={paySearch}
                    onChange={(e) => setPaySearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && loadCurrentSection('payments')}
                  />
                </label>
                <div className="mobile-chip-row">
                  {(['all', 'pending', 'verified', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`mobile-chip ${payStatusFilter === st ? 'mobile-chip--blue' : ''}`}
                      onClick={() => setPayStatusFilter(st)}
                    >
                      {st[0].toUpperCase() + st.slice(1)}
                    </button>
                  ))}
                </div>
                <button type="button" className="dash-blue-btn btn-sm" onClick={() => loadCurrentSection('payments')}>Search</button>
              </div>

              <div className="dash-table-scroll">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Business &amp; Owner</th>
                      <th>Plan &amp; Amount</th>
                      <th>Method &amp; Ref</th>
                      <th>Submitted</th>
                      <th>Temp Access (48h)</th>
                      <th>Monthly Grants</th>
                      <th>Status</th>
                      <th className="th-right">Verification Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => {
                      const remSec = p.temp_expires_at && p.temp_grant_status === 'active'
                        ? computeRemainingSeconds(p.temp_expires_at, syncedNowMs)
                        : 0
                      return (
                        <tr key={p.id}>
                          <td className="td-strong">
                            {p.business_name}
                            <div className="td-sub-sku">{p.business_owner} • {p.business_email}</div>
                          </td>
                          <td>
                            <strong>{p.plan_name}</strong>
                            <div className="td-sub-sku">
                              Submitted: {formatUGX(p.submitted_amount_ugx)} (Exp: {formatUGX(p.expected_amount_ugx)})
                            </div>
                          </td>
                          <td>
                            <strong>{p.reference || '—'}</strong>
                            <div className="td-sub-sku">
                              {p.payment_method}
                              {p.evidence_url && (
                                <> • <a href={p.evidence_url} target="_blank" rel="noopener noreferrer" className="inline-link">Evidence</a></>
                              )}
                            </div>
                          </td>
                          <td className="td-muted">{formatKampalaDateTime(p.submitted_at)}</td>
                          <td>
                            {p.temp_grant_id ? (
                              <div>
                                <span className={`status-badge ${p.temp_grant_status === 'active' ? 'status-badge--processing' : p.temp_grant_status === 'converted' ? 'status-badge--delivered' : 'status-badge--cancelled'}`}>
                                  {p.temp_grant_status}
                                </span>
                                <div className="td-sub-sku">
                                  {p.temp_grant_status === 'active' ? `Left: ${formatRemainingDuration(remSec)}` : `Exp: ${formatKampalaDateTime(p.temp_expires_at)}`}
                                </div>
                              </div>
                            ) : (
                              <span className="td-muted">Not issued</span>
                            )}
                          </td>
                          <td>
                            <span className={`status-badge ${p.monthly_grants_used >= p.monthly_grants_limit ? 'status-badge--cancelled' : 'status-badge--pending'}`}>
                              {p.monthly_grants_used} / {p.monthly_grants_limit}
                            </span>
                          </td>
                          <td>
                            <span className={`status-badge ${p.verification_status === 'verified' ? 'status-badge--delivered' : p.verification_status === 'rejected' ? 'status-badge--cancelled' : 'status-badge--pending'}`}>
                              {p.verification_status}
                            </span>
                            {p.rejection_reason && <div className="td-sub-sku" style={{ color: '#dc2626' }}>{p.rejection_reason}</div>}
                          </td>
                          <td className="td-right">
                            {p.verification_status === 'pending' ? (
                              <div className="table-icon-actions">
                                <button
                                  type="button"
                                  className="dash-blue-btn btn-sm"
                                  onClick={() => {
                                    setActionReason('')
                                    setConfirmModal({
                                      type: 'approve',
                                      id: p.id,
                                      title: `Approve Payment (${p.reference})`,
                                      subtitle: `Confirm you verified ${formatUGX(p.submitted_amount_ugx)} via ${p.payment_method} in actual merchant/bank records. Full paid ${p.plan_name} period starts NOW (approval time).`,
                                      notifyEmail: p.business_email,
                                      requireReason: false,
                                      placeholder: 'Optional merchant reconciliation note...',
                                    })
                                  }}
                                >
                                  Verify &amp; Approve
                                </button>
                                <button
                                  type="button"
                                  className="dash-outline-btn btn-sm"
                                  onClick={() => {
                                    setActionReason('')
                                    setConfirmModal({
                                      type: 'info',
                                      id: p.id,
                                      title: `Request Info (${p.reference})`,
                                      subtitle: 'Ask the business owner for clarification without rejecting yet.',
                                      requireReason: true,
                                      placeholder: 'What additional transaction proof is needed?',
                                    })
                                  }}
                                >
                                  Request Info
                                </button>
                                <button
                                  type="button"
                                  className="dash-outline-btn btn-sm"
                                  style={{ color: '#dc2626', borderColor: '#fecaca' }}
                                  onClick={() => {
                                    setActionReason('')
                                    setConfirmModal({
                                      type: 'reject',
                                      id: p.id,
                                      title: `Reject Payment (${p.reference})`,
                                      subtitle: 'Rejecting immediately revokes any active 48-hour temporary paid access and restores previous entitlements.',
                                      notifyEmail: p.business_email,
                                      requireReason: true,
                                      placeholder: 'Required explanation shown to customer...',
                                    })
                                  }}
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="td-muted">{p.verified_at ? formatKampalaDateTime(p.verified_at) : 'Closed'}</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                    {payments.length === 0 && <tr><td colSpan={8} className="td-empty">No subscription payments match your filter.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 5. TEMPORARY ACCESS MANAGEMENT ==================== */}
          {section === 'temp-access' && (
            <div className="sa-stack">
              <div className="payment-order-banner">
                <span className="payment-info-dot">48h</span>
                <div className="payment-banner-copy">
                  <strong>Enforced 48-Hour Temporary Verification Access Policy</strong>
                  <span>Max 5 issued grants per business per Africa/Kampala calendar month • Max 1 active grant per business • Real-time server-enforced expiry • Never deducted from paid subscription duration.</span>
                </div>
              </div>

              <div className="sa-card sa-card--table">
                <div className="dash-filter-bar">
                  <label className="dash-search-wrap">
                    <SearchIcon />
                    <input
                      type="text"
                      placeholder="Search business, payment reference, or plan..."
                      value={grantSearch}
                      onChange={(e) => setGrantSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && loadCurrentSection('temp-access')}
                    />
                  </label>
                  <div className="mobile-chip-row">
                    {(['all', 'active', 'expired', 'revoked', 'converted'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`mobile-chip ${grantStatusFilter === st ? 'mobile-chip--blue' : ''}`}
                        onClick={() => setGrantStatusFilter(st)}
                      >
                        {st[0].toUpperCase() + st.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="dash-table-scroll">
                  <table className="dash-table">
                    <thead>
                      <tr>
                        <th>Business</th>
                        <th>Payment Ref &amp; Status</th>
                        <th>Plan</th>
                        <th>Issued (EAT)</th>
                        <th>Expires (EAT)</th>
                        <th>Remaining</th>
                        <th>Monthly Usage</th>
                        <th>Grant Status</th>
                        <th className="th-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grants.map((g) => {
                        const rem = g.status === 'active' ? computeRemainingSeconds(g.expires_at, syncedNowMs) : 0
                        return (
                          <tr key={g.id}>
                            <td className="td-strong">{g.business_name}<div className="td-sub-sku">{g.business_owner}</div></td>
                            <td><strong>{g.payment_reference || '—'}</strong><div className="td-sub-sku">Payment: {g.payment_status}</div></td>
                            <td>{g.plan_name}</td>
                            <td className="td-muted">{formatKampalaDateTime(g.granted_at)}</td>
                            <td className="td-muted">{formatKampalaDateTime(g.expires_at)}</td>
                            <td className="td-strong">{g.status === 'active' ? formatRemainingDuration(rem) : '—'}</td>
                            <td>
                              <strong>{g.monthly_grants_used} / {g.monthly_grants_limit}</strong>
                              <div className="td-sub-sku">{Math.max(0, g.monthly_grants_limit - g.monthly_grants_used)} left</div>
                            </td>
                            <td>
                              <span className={`status-badge ${g.status === 'active' ? 'status-badge--processing' : g.status === 'converted' ? 'status-badge--delivered' : 'status-badge--cancelled'}`}>
                                {g.status}
                              </span>
                            </td>
                            <td className="td-right">
                              {g.status === 'active' ? (
                                <button
                                  type="button"
                                  className="dash-outline-btn btn-sm"
                                  style={{ color: '#dc2626', borderColor: '#fecaca' }}
                                  onClick={() => {
                                    setActionReason('')
                                    setConfirmModal({
                                      type: 'revoke',
                                      id: g.id,
                                      title: `Revoke 48h Access — ${g.business_name}`,
                                      subtitle: 'Immediately ends temporary paid access and restores previous entitlements. Logged in immutable audit trail.',
                                      requireReason: true,
                                      placeholder: 'Required revocation reason...',
                                    })
                                  }}
                                >
                                  Revoke
                                </button>
                              ) : (
                                <span className="td-muted">{g.revoked_reason || '—'}</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                      {grants.length === 0 && <tr><td colSpan={9} className="td-empty">No temporary access grants recorded yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 6. PLANS & SUBSCRIPTIONS ==================== */}
          {section === 'plans' && (
            <div className="sa-stack">
              <div className="dash-page-head">
                <div />
                <button
                  type="button"
                  className="dash-blue-btn"
                  onClick={() =>
                    setEditingPlan({
                      code: '',
                      name: '',
                      short_name: '',
                      tagline: '',
                      price_ugx: 0,
                      billing_duration_days: 30,
                      max_products: '',
                      max_customers: '',
                      max_monthly_orders: '',
                      max_team_members: 1,
                      can_export: false,
                      has_advanced_reports: false,
                      has_staff_roles: false,
                      has_audit_logs: false,
                      has_priority_support: false,
                      featuresText: '',
                      is_active: true,
                      apply_to_existing: false,
                    })
                  }
                >
                  + Create New Plan
                </button>
              </div>

              <div className="plan-cards-grid">
                {plans.map((p) => (
                  <article key={p.code} className="plan-tier-card">
                    <div className="ptc-top">
                      <div className="ptc-title-row">
                        <h3>{p.name}</h3>
                        <span className={`status-badge ${p.is_active ? 'status-badge--delivered' : 'status-badge--cancelled'}`}>
                          {p.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <div className="ptc-price">
                        <strong>{formatUGX(p.price_ugx)}</strong>
                        <span>/ {p.billing_duration_days} days</span>
                      </div>
                      <p className="ptc-tagline">{p.tagline}</p>
                    </div>
                    <div className="td-sub-sku" style={{ lineHeight: 1.7 }}>
                      Products: <strong>{p.max_products ?? 'Unlimited'}</strong> • Customers: <strong>{p.max_customers ?? 'Unlimited'}</strong><br />
                      Orders/mo: <strong>{p.max_monthly_orders ?? 'Unlimited'}</strong> • Staff: <strong>{p.max_team_members}</strong><br />
                      Active Subscribers: <strong>{p.active_subscribers ?? 0}</strong>
                    </div>
                    <button
                      type="button"
                      className="dash-outline-btn full-width-btn"
                      onClick={() =>
                        setEditingPlan({
                          ...p,
                          max_products: p.max_products ?? '',
                          max_customers: p.max_customers ?? '',
                          max_monthly_orders: p.max_monthly_orders ?? '',
                          featuresText: Array.isArray(p.features) ? p.features.join('\n') : '',
                          apply_to_existing: false,
                        })
                      }
                    >
                      Edit Plan &amp; Entitlements
                    </button>
                  </article>
                ))}
              </div>

              <section className="sa-card sa-card--table">
                <div className="dash-card-head">
                  <h2>All Workspace Subscriptions ({subscriptions.length})</h2>
                </div>
                <div className="dash-table-scroll">
                  <table className="dash-table">
                    <thead>
                      <tr><th>Business</th><th>Plan</th><th>Price</th><th>Status</th><th>Paid Start</th><th>Paid Expiry</th></tr>
                    </thead>
                    <tbody>
                      {subscriptions.map((s) => (
                        <tr key={String(s.id)}>
                          <td className="td-strong">{String(s.business_name)}<div className="td-sub-sku">{String(s.owner_full_name || '')}</div></td>
                          <td>{String(s.plan_name)}</td>
                          <td className="td-strong">{formatUGX(Number(s.price_ugx || 0))}</td>
                          <td><span className="status-badge status-badge--delivered">{String(s.status)}</span></td>
                          <td className="td-muted">{formatKampalaDateTime(s.started_at as string | null)}</td>
                          <td className="td-muted">{formatKampalaDateTime(s.expires_at as string | null)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* ==================== 7. REVENUE & REPORTS ==================== */}
          {section === 'revenue' && (
            <div className="sa-stack">
              <div className="sa-card" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <div className="dash-field">
                    <label htmlFor="rev-from">From Date</label>
                    <input id="rev-from" type="date" value={revFrom} onChange={(e) => setRevFrom(e.target.value)} />
                  </div>
                  <div className="dash-field">
                    <label htmlFor="rev-to">To Date</label>
                    <input id="rev-to" type="date" value={revTo} onChange={(e) => setRevTo(e.target.value)} />
                  </div>
                  <button type="button" className="dash-blue-btn" style={{ alignSelf: 'flex-end' }} onClick={() => loadCurrentSection('revenue')}>
                    Apply Range
                  </button>
                </div>
                <button
                  type="button"
                  className="dash-navy-btn"
                  onClick={async () => {
                    try {
                      await superadminApi.downloadRevenueCsv('all')
                      notify('CSV report downloaded.')
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Export failed.')
                    }
                  }}
                >
                  Export Payments CSV
                </button>
              </div>

              <div className="kpi-grid kpi-grid--4">
                <article className="kpi-card">
                  <span className="kpi-label">Verified Revenue (UGX)</span>
                  <strong className="kpi-value">{formatUGX(revenue?.summary.verified_revenue_ugx ?? 0)}</strong>
                  <span className="kpi-trend kpi-trend--up">{revenue?.summary.verified_count ?? 0} verified payments</span>
                </article>
                <article className="kpi-card">
                  <span className="kpi-label">Pending (Not Revenue)</span>
                  <strong className="kpi-value">{formatUGX(revenue?.summary.pending_amount_ugx ?? 0)}</strong>
                  <span className="kpi-trend">{revenue?.summary.pending_count ?? 0} awaiting review</span>
                </article>
                <article className="kpi-card">
                  <span className="kpi-label">Rejected Payments</span>
                  <strong className="kpi-value">{formatUGX(revenue?.summary.rejected_amount_ugx ?? 0)}</strong>
                  <span className="kpi-trend kpi-trend--down">{revenue?.summary.rejected_count ?? 0} rejected</span>
                </article>
                <article className="kpi-card">
                  <span className="kpi-label">Refunded</span>
                  <strong className="kpi-value">{formatUGX(revenue?.summary.refunded_amount_ugx ?? 0)}</strong>
                  <span className="kpi-trend">Currency: UGX</span>
                </article>
              </div>

              <div className="sa-row-2">
                <section className="sa-card">
                  <div className="dash-card-head"><h2>Verified Revenue by Plan</h2></div>
                  <div className="order-summary-lines">
                    {(revenue?.by_plan ?? []).map((row) => (
                      <div className="summary-line" key={row.plan_code}>
                        <span>{row.plan_name} ({row.payments} payments)</span>
                        <strong>{formatUGX(row.revenue_ugx)}</strong>
                      </div>
                    ))}
                    {(revenue?.by_plan ?? []).length === 0 && <p className="empty-inline-note">No verified payments in this date range.</p>}
                  </div>
                </section>

                <section className="sa-card">
                  <div className="dash-card-head"><h2>Verified Revenue by Method</h2></div>
                  <div className="order-summary-lines">
                    {(revenue?.by_method ?? []).map((row) => (
                      <div className="summary-line" key={row.payment_method}>
                        <span>{row.payment_method} ({row.payments})</span>
                        <strong>{formatUGX(row.revenue_ugx)}</strong>
                      </div>
                    ))}
                    {(revenue?.by_method ?? []).length === 0 && <p className="empty-inline-note">No verified payments in this date range.</p>}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ==================== 8. AUDIT LOGS & SECURITY ==================== */}
          {section === 'audit' && (
            <div className="sa-card sa-card--table">
              <div className="dash-filter-bar">
                <div className="mobile-chip-row">
                  {(['all', 'payment_submitted', 'temporary_access_granted', 'temporary_access_expired', 'temporary_access_revoked', 'payment_approved', 'payment_rejected', 'business_suspended', 'admin_access_attempt'] as const).map((act) => (
                    <button
                      key={act}
                      type="button"
                      className={`mobile-chip ${auditActionFilter === act ? 'mobile-chip--blue' : ''}`}
                      onClick={() => setAuditActionFilter(act)}
                    >
                      {act === 'all' ? 'All Events' : act.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="dash-table-scroll">
                <table className="dash-table">
                  <thead>
                    <tr><th>Timestamp (EAT)</th><th>Action</th><th>Actor Role</th><th>Business</th><th>Entity ID</th><th>Reason</th><th>Outcome</th></tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="td-muted">{formatKampalaDateTime(l.created_at)}</td>
                        <td className="td-strong">{l.action}</td>
                        <td><span className="status-badge status-badge--processing">{l.actor_role}</span></td>
                        <td>{l.business_name || 'Platform'}</td>
                        <td className="td-muted">{l.entity_id ? `${l.entity_id.slice(0, 8)}…` : '—'}</td>
                        <td>{l.reason || '—'}</td>
                        <td><span className={`status-badge ${l.outcome === 'success' ? 'status-badge--delivered' : 'status-badge--cancelled'}`}>{l.outcome}</span></td>
                      </tr>
                    ))}
                    {auditLogs.length === 0 && <tr><td colSpan={7} className="td-empty">No audit events recorded yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 9. SUPPORT CENTRE ==================== */}
          {section === 'support' && (
            <div className="sa-support-grid">
              <section className="sa-card sa-card--table">
                <div className="dash-filter-bar">
                  <div className="mobile-chip-row">
                    {(['all', 'open', 'in_progress', 'resolved', 'closed'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`mobile-chip ${ticketFilter === st ? 'mobile-chip--blue' : ''}`}
                        onClick={() => setTicketFilter(st)}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sa-ticket-list">
                  {tickets.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`sa-ticket-item ${activeTicket?.id === t.id ? 'sa-ticket-item--active' : ''}`}
                      onClick={() => {
                        setActiveTicketId(t.id)
                        setReplyStatus(t.status)
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong>{t.subject}</strong>
                        <span className="status-badge status-badge--pending">{t.status}</span>
                      </div>
                      <span className="td-sub-sku">{t.business_name} • {t.category} • {formatRelativeShort(t.updated_at)}</span>
                    </button>
                  ))}
                  {tickets.length === 0 && <p className="td-empty">No support tickets in this queue.</p>}
                </div>
              </section>

              <section className="sa-card">
                {activeTicket ? (
                  <div className="sa-stack">
                    <div className="dash-card-head">
                      <div>
                        <h2>{activeTicket.subject}</h2>
                        <p className="card-sub-copy">{activeTicket.business_name} ({activeTicket.owner_full_name} • {activeTicket.business_email})</p>
                      </div>
                      <span className="status-badge status-badge--processing">{activeTicket.priority}</span>
                    </div>

                    <div className="sa-messages-box">
                      {activeTicket.messages.map((m) => (
                        <div key={m.id} className={`sa-msg ${m.sender_role === 'admin' ? 'sa-msg--admin' : ''} ${m.is_internal ? 'sa-msg--internal' : ''}`}>
                          <div className="sa-msg-meta">
                            <strong>{m.is_internal ? 'Internal Admin Note (Hidden from Customer)' : m.sender_role === 'admin' ? 'STRIZH Support' : activeTicket.owner_full_name}</strong>
                            <span>{formatKampalaDateTime(m.created_at)}</span>
                          </div>
                          <p>{m.body}</p>
                        </div>
                      ))}
                    </div>

                    <form className="form-section-card" onSubmit={handleSendTicketReply}>
                      <div className="profile-fields-grid">
                        <div className="dash-field">
                          <label htmlFor="t-status">Ticket Status</label>
                          <select id="t-status" value={replyStatus} onChange={(e) => setReplyStatus(e.target.value)}>
                            <option value="open">Open</option>
                            <option value="in_progress">In Progress</option>
                            <option value="waiting_customer">Waiting Customer</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                        </div>
                        <label className="toggle-pill" style={{ alignSelf: 'end', paddingBottom: 8 }}>
                          <input type="checkbox" checked={replyInternal} onChange={(e) => setReplyInternal(e.target.checked)} />
                          <span>Internal Note Only (Hidden from Customer)</span>
                        </label>
                      </div>
                      <div className="dash-field">
                        <label htmlFor="t-reply">Response / Note</label>
                        <textarea
                          id="t-reply"
                          rows={3}
                          style={{ padding: 12, borderRadius: 9, border: '1.25px solid #d5deec' }}
                          placeholder={replyInternal ? 'Private internal note for administrators...' : 'Write response to business owner...'}
                          value={replyBody}
                          onChange={(e) => setReplyBody(e.target.value)}
                        />
                      </div>
                      <div className="form-footer-actions">
                        <button type="submit" className="dash-navy-btn" disabled={actionBusy}>
                          {actionBusy ? 'Saving…' : replyInternal ? 'Save Internal Note' : 'Send Reply & Update Status'}
                        </button>
                      </div>
                    </form>
                  </div>
                ) : (
                  <p className="empty-inline-note">Select a support ticket to inspect details and respond.</p>
                )}
              </section>
            </div>
          )}

          {/* ==================== 10. PLATFORM SETTINGS ==================== */}
          {section === 'settings' && settings && (
            <form className="sa-card spacious-card" onSubmit={handleSavePlatformSettings}>
              <h2>Global Platform Configuration</h2>
              <div className="profile-fields-grid">
                <div className="dash-field">
                  <label htmlFor="ps-name">Platform Name</label>
                  <input id="ps-name" type="text" required value={settings.platform_name} onChange={(e) => setSettings({ ...settings, platform_name: e.target.value })} />
                </div>
                <div className="dash-field">
                  <label htmlFor="ps-email">Support Email</label>
                  <input id="ps-email" type="email" required value={settings.support_email} onChange={(e) => setSettings({ ...settings, support_email: e.target.value })} />
                </div>
                <div className="dash-field">
                  <label htmlFor="ps-curr">Default Currency</label>
                  <input id="ps-curr" type="text" required value={settings.default_currency} onChange={(e) => setSettings({ ...settings, default_currency: e.target.value })} />
                </div>
                <div className="dash-field">
                  <label htmlFor="ps-tz">Default Timezone</label>
                  <input id="ps-tz" type="text" required value={settings.default_timezone} onChange={(e) => setSettings({ ...settings, default_timezone: e.target.value })} />
                </div>
                <div className="dash-field">
                  <label htmlFor="ps-hrs">Temporary Access Duration (Hours)</label>
                  <input id="ps-hrs" type="number" min={1} max={168} value={settings.temp_access_duration_hours} onChange={(e) => setSettings({ ...settings, temp_access_duration_hours: Number(e.target.value) || 48 })} />
                </div>
                <div className="dash-field">
                  <label htmlFor="ps-lim">Monthly Temporary Grant Limit</label>
                  <input id="ps-lim" type="number" min={0} max={20} value={settings.temp_access_monthly_limit} onChange={(e) => setSettings({ ...settings, temp_access_monthly_limit: Number(e.target.value) || 5 })} />
                </div>
                <div className="dash-field">
                  <label htmlFor="ps-grace">Grace Period (Days)</label>
                  <input id="ps-grace" type="number" min={0} max={30} value={settings.grace_period_days} onChange={(e) => setSettings({ ...settings, grace_period_days: Number(e.target.value) || 3 })} />
                </div>
              </div>

              <div className="dash-field">
                <label htmlFor="ps-inst">Manual Payment Instructions (Shown on Customer Billing)</label>
                <textarea
                  id="ps-inst"
                  rows={3}
                  style={{ padding: 12, borderRadius: 9, border: '1.25px solid #d5deec' }}
                  value={settings.payment_instructions}
                  onChange={(e) => setSettings({ ...settings, payment_instructions: e.target.value })}
                />
              </div>

              <div className="settings-integration-row">
                <div>
                  <strong>Maintenance Mode</strong>
                  <span>Temporarily flag platform maintenance across workspaces</span>
                </div>
                <label className="toggle-pill">
                  <input type="checkbox" checked={settings.maintenance_mode} onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked })} />
                  <span>{settings.maintenance_mode ? 'Active' : 'Off'}</span>
                </label>
              </div>

              <div className="form-footer-actions form-footer-actions--bordered">
                <button type="submit" className="dash-navy-btn" disabled={savingSettings}>
                  {savingSettings ? 'Saving…' : 'Save Platform Settings'}
                </button>
              </div>
            </form>
          )}
        </main>
      </div>

      {/* CONFIRMATION MODAL (Approve / Reject / Request Info / Revoke / Suspend / Restore) */}
      {confirmModal && (
        <div className="dash-modal-backdrop" onClick={() => !actionBusy && setConfirmModal(null)}>
          <form className="dash-modal" onSubmit={executeConfirmedAction} onClick={(e) => e.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>{confirmModal.title}</h3>
              <button type="button" className="modal-close-btn" onClick={() => !actionBusy && setConfirmModal(null)}>×</button>
            </div>
            <p className="card-sub-copy" style={{ marginBottom: 14 }}>{confirmModal.subtitle}</p>
            <div className="dash-field">
              <label htmlFor="sa-confirm-reason">
                {confirmModal.requireReason ? 'Reason / Note (Required)' : 'Audit Note (Optional)'}
              </label>
              <textarea
                id="sa-confirm-reason"
                rows={3}
                required={confirmModal.requireReason}
                style={{ padding: 12, borderRadius: 9, border: '1.25px solid #d5deec' }}
                placeholder={confirmModal.placeholder}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
              />
            </div>
            <div className="form-footer-actions" style={{ marginTop: 14 }}>
              <button type="button" className="dash-outline-btn" onClick={() => setConfirmModal(null)} disabled={actionBusy}>Cancel</button>
              <button type="submit" className="dash-navy-btn" disabled={actionBusy}>
                {actionBusy ? 'Processing…' : 'Confirm Action'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* INSPECT BUSINESS MODAL */}
      {inspectBiz && (
        <div className="dash-modal-backdrop" onClick={() => setInspectBiz(null)}>
          <div className="dash-modal" style={{ width: 'min(100%, 720px)' }} onClick={(e) => e.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>Business Inspection — {String(inspectBiz.business.name)}</h3>
              <button type="button" className="modal-close-btn" onClick={() => setInspectBiz(null)}>×</button>
            </div>
            <div className="sa-stack">
              <div className="order-summary-lines">
                <div className="summary-line"><span>Business ID</span><strong>{String(inspectBiz.business.id)}</strong></div>
                <div className="summary-line"><span>Owner</span><strong>{String(inspectBiz.business.owner_full_name || '—')} ({String(inspectBiz.business.email || '—')})</strong></div>
                <div className="summary-line"><span>Account Status</span><strong>{String(inspectBiz.business.account_status)}</strong></div>
                <div className="summary-line"><span>Effective Plan</span><strong>{String(inspectBiz.entitlements?.effective_plan_name || 'Free Plan')} ({String(inspectBiz.entitlements?.access_source || 'free')})</strong></div>
              </div>
              <h4 style={{ margin: '6px 0 0' }}>Payment History ({inspectBiz.payments.length})</h4>
              <div className="order-summary-lines">
                {inspectBiz.payments.slice(0, 6).map((p) => (
                  <div className="summary-line" key={String(p.id)}>
                    <span>{String(p.reference || '—')} • {String(p.plan_name)}</span>
                    <strong>{formatUGX(Number(p.submitted_amount_ugx || 0))} ({String(p.verification_status)})</strong>
                  </div>
                ))}
                {inspectBiz.payments.length === 0 && <p className="empty-inline-note">No subscription payments submitted.</p>}
              </div>
              <h4 style={{ margin: '6px 0 0' }}>Temporary Access History ({inspectBiz.temporary_grants.length})</h4>
              <div className="order-summary-lines">
                {inspectBiz.temporary_grants.slice(0, 6).map((g) => (
                  <div className="summary-line" key={String(g.id)}>
                    <span>{String(g.plan_code)} • Issued {formatKampalaDateTime(String(g.granted_at))}</span>
                    <strong>{String(g.status)}</strong>
                  </div>
                ))}
                {inspectBiz.temporary_grants.length === 0 && <p className="empty-inline-note">No temporary grants issued.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT / CREATE PLAN MODAL */}
      {editingPlan && (
        <div className="dash-modal-backdrop" onClick={() => !actionBusy && setEditingPlan(null)}>
          <form className="dash-modal" style={{ width: 'min(100%, 620px)' }} onSubmit={handleSavePlan} onClick={(e) => e.stopPropagation()}>
            <div className="dash-modal-head">
              <h3>{editingPlan.code ? `Edit Plan: ${String(editingPlan.code)}` : 'Create Subscription Plan'}</h3>
              <button type="button" className="modal-close-btn" onClick={() => !actionBusy && setEditingPlan(null)}>×</button>
            </div>
            <div className="profile-fields-grid">
              <div className="dash-field">
                <label>Plan Code</label>
                <input type="text" required value={String(editingPlan.code || '')} onChange={(e) => setEditingPlan({ ...editingPlan, code: e.target.value })} placeholder="e.g. pro" />
              </div>
              <div className="dash-field">
                <label>Plan Name</label>
                <input type="text" required value={String(editingPlan.name || '')} onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })} />
              </div>
              <div className="dash-field">
                <label>Short Name</label>
                <input type="text" required value={String(editingPlan.short_name || '')} onChange={(e) => setEditingPlan({ ...editingPlan, short_name: e.target.value })} />
              </div>
              <div className="dash-field">
                <label>Monthly Price (UGX)</label>
                <input type="number" min={0} required value={Number(editingPlan.price_ugx || 0)} onChange={(e) => setEditingPlan({ ...editingPlan, price_ugx: Number(e.target.value) })} />
              </div>
              <div className="dash-field">
                <label>Duration (Days)</label>
                <input type="number" min={1} required value={Number(editingPlan.billing_duration_days || 30)} onChange={(e) => setEditingPlan({ ...editingPlan, billing_duration_days: Number(e.target.value) })} />
              </div>
              <div className="dash-field">
                <label>Max Products (blank = unlimited)</label>
                <input type="number" min={0} value={String(editingPlan.max_products ?? '')} onChange={(e) => setEditingPlan({ ...editingPlan, max_products: e.target.value })} />
              </div>
              <div className="dash-field">
                <label>Max Customers (blank = unlimited)</label>
                <input type="number" min={0} value={String(editingPlan.max_customers ?? '')} onChange={(e) => setEditingPlan({ ...editingPlan, max_customers: e.target.value })} />
              </div>
              <div className="dash-field">
                <label>Max Orders/mo (blank = unlimited)</label>
                <input type="number" min={0} value={String(editingPlan.max_monthly_orders ?? '')} onChange={(e) => setEditingPlan({ ...editingPlan, max_monthly_orders: e.target.value })} />
              </div>
              <div className="dash-field">
                <label>Max Team Seats</label>
                <input type="number" min={1} required value={Number(editingPlan.max_team_members || 1)} onChange={(e) => setEditingPlan({ ...editingPlan, max_team_members: Number(e.target.value) })} />
              </div>
            </div>
            <div className="dash-field" style={{ marginTop: 10 }}>
              <label>Features (one per line)</label>
              <textarea rows={3} style={{ padding: 10, borderRadius: 9, border: '1.25px solid #d5deec' }} value={String(editingPlan.featuresText || '')} onChange={(e) => setEditingPlan({ ...editingPlan, featuresText: e.target.value })} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
              <label className="toggle-pill">
                <input type="checkbox" checked={Boolean(editingPlan.is_active)} onChange={(e) => setEditingPlan({ ...editingPlan, is_active: e.target.checked })} />
                <span>Plan Enabled &amp; Visible for New Subscriptions</span>
              </label>
              <label className="toggle-pill">
                <input type="checkbox" checked={Boolean(editingPlan.apply_to_existing)} onChange={(e) => setEditingPlan({ ...editingPlan, apply_to_existing: e.target.checked })} />
                <span>Apply changes to existing subscribers (unchecked = grandfather existing subscribers)</span>
              </label>
            </div>
            <div className="form-footer-actions" style={{ marginTop: 14 }}>
              <button type="button" className="dash-outline-btn" onClick={() => setEditingPlan(null)}>Cancel</button>
              <button type="submit" className="dash-navy-btn" disabled={actionBusy}>{actionBusy ? 'Saving…' : 'Save Plan'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
