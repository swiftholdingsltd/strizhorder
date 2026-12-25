import { useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { setAuthRemember, supabase } from './lib/supabase'
import { BrandPanel } from './components/BrandPanel'
import { QueueDashboard, type QueueSection } from './components/QueueDashboard'
import { SuperadminDashboard } from './components/SuperadminDashboard'
import { PublicRegistrationPage } from './components/PublicRegistrationPage'
import { PublicTicketTracker } from './components/PublicTicketTracker'
import { PublicRadarBoard } from './components/PublicRadarBoard'
import { LegalPage, type LegalDocType } from './components/LegalModal'
import { OnboardingWizard } from './components/OnboardingWizard'
import { PlanSelectorScreen } from './components/PlanSelectorScreen'
import { UserIcon } from './components/DashboardIcons'
import { dbUpdateBusinessProfile, dbUpdateSubscriptionPlan, loadLiveWorkspace } from './lib/db'
import type { PlanCode } from './lib/plans'
import {
  ArrowLeftIcon,
  BottomWaveBanner,
  EyeIcon,
  EyeOffIcon,
  ForgotPasswordIllustration,
  GoogleLogo,
  HashIcon,
  LockIcon,
  MailIcon,
  MobileCurvedHeader,
  PhoneIcon,
  ResetSentIllustration,
  SendPlaneIcon,
  SignInArrowIcon,
  StoreIcon,
  StrizhLogoMark,
  UserPlusIcon,
} from './components/Icons'

type AuthView = 'login' | 'signup' | 'forgot' | 'reset-sent' | 'verify' | 'reset' | 'onboarding' | 'choose-plan' | 'ready' | 'dashboard' | 'superadmin'
type Verification = { identifier: string; type: 'signup' | 'sms' | 'recovery' }

const DASHBOARD_SCREEN_MAP: Record<string, QueueSection> = {
  dashboard: 'dashboard',
  queue: 'queue',
  customers: 'customers',
  team: 'team',
  reports: 'reports',
  settings: 'settings',
  subscription: 'settings',
  notifications: 'notifications',
}

type PublicRoute =
  | { kind: 'register'; slug: string }
  | { kind: 'ticket'; token: string }
  | { kind: 'board'; slug: string; token: string }
  | null

function parsePublicRoute(): PublicRoute {
  if (typeof window === 'undefined') return null
  const path = window.location.pathname
  const params = new URLSearchParams(window.location.search)

  const regMatch = path.match(/^\/q\/([^/]+)\/register\/?$/i)
  if (regMatch) return { kind: 'register', slug: decodeURIComponent(regMatch[1]) }

  const ticketMatch = path.match(/^\/q\/ticket\/([^/]+)\/?$/i)
  if (ticketMatch) return { kind: 'ticket', token: decodeURIComponent(ticketMatch[1]) }

  const boardMatch = path.match(/^\/q\/([^/]+)\/board\/?$/i)
  if (boardMatch) {
    return {
      kind: 'board',
      slug: decodeURIComponent(boardMatch[1]),
      token: params.get('token') || '',
    }
  }
  return null
}

function getInitialScreen(): {
  view: AuthView
  mobileLanding: boolean
  pinLanding: boolean
  dashboardSection: QueueSection
} {
  if (typeof window === 'undefined') {
    return { view: 'login', mobileLanding: false, pinLanding: false, dashboardSection: 'dashboard' }
  }
  const params = new URLSearchParams(window.location.search)
  const screen = params.get('screen')
  const pathname = window.location.pathname.toLowerCase()
  const isMobile = window.matchMedia('(max-width: 768px)').matches

  if (pathname === '/superadmin' || pathname.startsWith('/superadmin/') || screen === 'superadmin') {
    return { view: 'superadmin', mobileLanding: false, pinLanding: false, dashboardSection: 'dashboard' }
  }

  if (screen && DASHBOARD_SCREEN_MAP[screen]) {
    return {
      view: 'dashboard',
      mobileLanding: false,
      pinLanding: false,
      dashboardSection: DASHBOARD_SCREEN_MAP[screen],
    }
  }
  if (screen === 'landing') return { view: 'login', mobileLanding: true, pinLanding: true, dashboardSection: 'dashboard' }
  if (screen === 'login') return { view: 'login', mobileLanding: false, pinLanding: false, dashboardSection: 'dashboard' }
  if (screen === 'signup') return { view: 'signup', mobileLanding: false, pinLanding: false, dashboardSection: 'dashboard' }
  if (screen === 'forgot') return { view: 'forgot', mobileLanding: false, pinLanding: false, dashboardSection: 'dashboard' }
  if (screen === 'reset-sent') return { view: 'reset-sent', mobileLanding: false, pinLanding: false, dashboardSection: 'dashboard' }
  if (screen === 'onboarding') return { view: 'onboarding', mobileLanding: false, pinLanding: false, dashboardSection: 'dashboard' }
  if (screen === 'plans') return { view: 'choose-plan', mobileLanding: false, pinLanding: false, dashboardSection: 'dashboard' }
  if (screen === 'ready') return { view: 'ready', mobileLanding: false, pinLanding: false, dashboardSection: 'dashboard' }

  return { view: 'login', mobileLanding: isMobile, pinLanding: false, dashboardSection: 'dashboard' }
}

function App() {
  const publicRoute = parsePublicRoute()
  const initial = getInitialScreen()
  const [view, setView] = useState<AuthView>(initial.view)
  const [dashboardSection, setDashboardSection] = useState<QueueSection>(initial.dashboardSection)
  const [showMobileLanding, setShowMobileLanding] = useState(initial.mobileLanding)
  const [pinMobileLanding, setPinMobileLanding] = useState(initial.pinLanding)

  const [user, setUser] = useState<User | null>(null)
  const [identifier, setIdentifier] = useState('')
  const [fullName, setFullName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [signupPhone, setSignupPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [code, setCode] = useState('')
  const [otpCooldown, setOtpCooldown] = useState(0)
  const [remember, setRemember] = useState(true)
  const [agreeTerms, setAgreeTerms] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [verification, setVerification] = useState<Verification | null>(null)
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(() => {
    if (typeof window === 'undefined') return null
    const screen = new URLSearchParams(window.location.search).get('screen')
    if (screen === 'terms') return 'terms'
    if (screen === 'privacy') return 'privacy'
    return null
  })
  const [selectedInitialPlan, setSelectedInitialPlan] = useState<PlanCode>('free')

  useEffect(() => {
    if (!showMobileLanding || pinMobileLanding) return
    const timer = window.setTimeout(() => {
      setShowMobileLanding(false)
    }, 3800)
    return () => window.clearTimeout(timer)
  }, [showMobileLanding, pinMobileLanding])

  useEffect(() => {
    if (otpCooldown <= 0) return
    const timer = window.setInterval(() => {
      setOtpCooldown((sec) => (sec > 0 ? sec - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [otpCooldown])

  useEffect(() => {
    if (!supabase) return
    let active = true
    const hasExplicitScreen =
      typeof window !== 'undefined' &&
      (Boolean(new URLSearchParams(window.location.search).get('screen')) ||
        window.location.pathname.toLowerCase().startsWith('/superadmin'))

    async function routeSignedInUser(signedInUser: User) {
      if (!active) return
      setShowMobileLanding(false)
      if (hasExplicitScreen) return
      const workspace = await loadLiveWorkspace(signedInUser).catch(() => null)
      if (!active) return
      if (workspace) {
        setBusinessName(workspace.business.name)
        setSelectedInitialPlan(workspace.subscription.planCode)
        if (!workspace.business.onboardingCompleted) {
          setView('onboarding')
          return
        }
        if (!workspace.business.planSelected) {
          setView('choose-plan')
          return
        }
      }
      setView('dashboard')
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      const sessionUser = data.session?.user ?? null
      setUser(sessionUser)
      if (sessionUser) {
        routeSignedInUser(sessionUser)
      }
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null
      setUser(nextUser)
      if (event === 'PASSWORD_RECOVERY') {
        setShowMobileLanding(false)
        setView('reset')
      } else if (nextUser && event === 'SIGNED_IN') {
        routeSignedInUser(nextUser)
      } else if (event === 'SIGNED_OUT') {
        setView('login')
      }
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  function resetNotice() {
    setMessage('')
    setCode('')
  }

  function goToView(next: AuthView) {
    setShowMobileLanding(false)
    setView(next)
    resetNotice()
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    if (!supabase) {
      setMessage('Supabase is not configured. Check the local VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY values.')
      return
    }
    const value = identifier.trim()
    const isEmail = value.includes('@')
    const credentials = isEmail ? { email: value, password } : { phone: value, password }
    setBusy(true)
    try {
      setAuthRemember(remember)
      const { error } = await supabase.auth.signInWithPassword(credentials)
      if (error) throw error
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to complete sign-in.')
    } finally {
      setBusy(false)
    }
  }

  async function submitSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    if (!agreeTerms) {
      setMessage('Please agree to the Terms of Service and Privacy Policy to continue.')
      return
    }
    if (password.length < 8) {
      setMessage('Use a password with at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setMessage('The passwords do not match.')
      return
    }
    if (!supabase) {
      setMessage('Supabase is not configured. Check the local VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY values.')
      return
    }
    const email = signupEmail.trim()
    const phone = signupPhone.trim()
    const name = businessName.trim()
    setBusy(true)
    try {
      const options = {
        emailRedirectTo: window.location.origin,
        data: { full_name: fullName.trim(), business_name: name, phone },
      }
      const { data, error } = email
        ? await supabase.auth.signUp({ email, password, options })
        : await supabase.auth.signUp({ phone, password, options })
      if (error) throw error
      if (data.session) {
        setView('onboarding')
        return
      }
      const target = email || phone
      setVerification({ identifier: target, type: email ? 'signup' : 'sms' })
      setOtpCooldown(60)
      setView('verify')
      setMessage(`Enter the 6-digit verification code sent to ${target}.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to create your account.')
    } finally {
      setBusy(false)
    }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    const target = identifier.trim()
    if (!target) {
      setMessage('Enter your email address or phone number.')
      return
    }
    if (!supabase) {
      setMessage('Supabase is not configured. Check the local VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY values.')
      return
    }
    setBusy(true)
    if (target.includes('@')) {
      const { error } = await supabase.auth.resetPasswordForEmail(target, { redirectTo: window.location.origin })
      setBusy(false)
      if (error) setMessage(error.message)
      else {
        setVerification({ identifier: target, type: 'recovery' })
        setView('reset-sent')
      }
    } else {
      const { error } = await supabase.auth.signInWithOtp({ phone: target, options: { shouldCreateUser: false } })
      setBusy(false)
      if (error) setMessage(error.message)
      else {
        setVerification({ identifier: target, type: 'sms' })
        setView('verify')
        setMessage(`Enter the verification code sent to ${target}.`)
      }
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    if (!supabase || !verification) return
    setBusy(true)
    const identity = verification.identifier.includes('@')
      ? { email: verification.identifier, token: code.trim(), type: verification.type === 'recovery' ? 'recovery' as const : 'signup' as const }
      : { phone: verification.identifier, token: code.trim(), type: 'sms' as const }
    const { error } = await supabase.auth.verifyOtp(identity)
    setBusy(false)
    if (error) setMessage(error.message)
    else if (verification.type === 'recovery') setView('reset')
    else if (verification.type === 'signup') setView('onboarding')
    else setView('dashboard')
  }

  async function resendOtpCode() {
    if (!supabase || !verification || otpCooldown > 0) return
    setBusy(true)
    const target = verification.identifier
    const { error } = target.includes('@')
      ? await supabase.auth.resend({ type: 'signup', email: target })
      : await supabase.auth.signInWithOtp({ phone: target })
    setBusy(false)
    if (error) setMessage(error.message)
    else {
      setOtpCooldown(60)
      setMessage(`A fresh 6-digit code was sent to ${target}. Previous codes are now invalid.`)
    }
  }

  async function saveNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    if (!supabase) return
    if (password.length < 8) {
      setMessage('Use a password with at least 8 characters.')
      return
    }
    if (password !== confirmPassword) {
      setMessage('The passwords do not match.')
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setMessage(error.message)
    else {
      setView('dashboard')
      setMessage('Your password has been updated.')
    }
  }

  async function continueWithGoogle() {
    resetNotice()
    if (!supabase) {
      setMessage('Supabase is not configured. Check the local VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY values.')
      return
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setMessage(error.message)
  }

  async function signOut() {
    await supabase?.auth.signOut()
    setUser(null)
    setView('login')
    setPassword('')
    resetNotice()
  }

  async function handleInitialPlanChoice(planCode: PlanCode) {
    setSelectedInitialPlan(planCode)
    if (user) {
      const workspace = await loadLiveWorkspace(user).catch(() => null)
      if (workspace) {
        if (planCode === 'free') {
          await dbUpdateSubscriptionPlan(workspace.business.id, 'free').catch(() => undefined)
        }
        await dbUpdateBusinessProfile(workspace.business.id, {
          onboardingCompleted: true,
          planSelected: true,
        }).catch(() => undefined)
      }
    }
    if (planCode !== 'free') {
      setDashboardSection('settings')
      setView('dashboard')
      return
    }
    setView('ready')
  }

  // Public No-Login Queue Routes (Self-Registration, Private Ticket Tracker, Radar Board)
  if (publicRoute?.kind === 'register') {
    return <PublicRegistrationPage slug={publicRoute.slug} />
  }
  if (publicRoute?.kind === 'ticket') {
    return <PublicTicketTracker token={publicRoute.token} />
  }
  if (publicRoute?.kind === 'board') {
    return <PublicRadarBoard slug={publicRoute.slug} displayToken={publicRoute.token} />
  }

  if (view === 'superadmin') {
    return (
      <SuperadminDashboard
        user={user}
        onSignOut={signOut}
        onExitToApp={() => {
          window.history.replaceState({}, '', '/')
          setView(user ? 'dashboard' : 'login')
        }}
      />
    )
  }

  if (legalDoc) {
    return <LegalPage doc={legalDoc} onChangeDoc={setLegalDoc} onBack={() => setLegalDoc(null)} />
  }

  if (view === 'dashboard') {
    return (
      <QueueDashboard
        user={user}
        initialSection={dashboardSection}
        onSignOut={signOut}
      />
    )
  }

  if (view === 'onboarding') {
    return (
      <OnboardingWizard
        user={user}
        initialBusinessName={businessName}
        initialEmail={signupEmail || user?.email || ''}
        initialPhone={signupPhone || user?.phone || ''}
        onComplete={() => setView('choose-plan')}
      />
    )
  }

  if (view === 'choose-plan') {
    return (
      <PlanSelectorScreen
        businessName={businessName || (user?.user_metadata?.business_name as string | undefined) || 'Your Store'}
        currentPlan={selectedInitialPlan}
        onSelectPlan={handleInitialPlanChoice}
      />
    )
  }

  if (view === 'ready') {
    return (
      <main className="ready-screen">
        <div className="ready-card anim-card-enter">
          <div className="ready-confetti" aria-hidden="true">
            <span className="conf c1" />
            <span className="conf c2" />
            <span className="conf c3" />
            <span className="conf c4" />
            <span className="conf c5" />
            <span className="conf c6" />
          </div>
          <ResetSentIllustration className="ready-check-svg" />
          <h1>Your Queue Is Ready!</h1>
          <p>Start registering customers and managing waiting lines effortlessly with STRIZH Queue.</p>
          <button type="button" className="mobile-green-cta ready-cta" onClick={() => setView('dashboard')}>
            Go to Dashboard →
          </button>
        </div>
        <BottomWaveBanner className="ready-bottom-waves" />
      </main>
    )
  }

  const isLogin = view === 'login'
  const isSignup = view === 'signup'
  const isForgot = view === 'forgot'
  const isResetSent = view === 'reset-sent'
  const hasMobileCurvedHeader = isSignup || isForgot || isResetSent || view === 'verify' || view === 'reset'

  return (
    <main className={`auth-shell ${showMobileLanding ? 'auth-shell--mobile-landing' : ''}`} data-view={view}>
      {/* Left Desktop Brand Panel / Mobile Landing Splash */}
      <BrandPanel
        mobileLanding={showMobileLanding}
        onContinue={() => {
          setPinMobileLanding(false)
          setShowMobileLanding(false)
        }}
      />

      {/* Right Desktop Auth Panel & Mobile White Screens */}
      <section className={`auth-panel auth-panel--${view}`} aria-label="Account authentication">
        {hasMobileCurvedHeader && (
          <MobileCurvedHeader
            showBack={!isResetSent}
            greenAccent={isResetSent}
            onBack={() => goToView(view === 'verify' && verification?.type === 'recovery' ? 'forgot' : 'login')}
          />
        )}

        <div className={`auth-card auth-card--${view} anim-card-enter`} key={view}>
          {isLogin && (
            <button
              type="button"
              className="mobile-login-logo-btn"
              onClick={() => {
                setPinMobileLanding(true)
                setShowMobileLanding(true)
              }}
              aria-label="View Strizh Orders overview"
            >
              <StrizhLogoMark className="mobile-login-logo" />
            </button>
          )}

          {/* ==================== LOGIN VIEW ==================== */}
          {isLogin && (
            <>
              <h2 className="auth-heading">Welcome Back!</h2>
              <p className="auth-subtitle">Sign in to your account</p>

              <form className="auth-form" onSubmit={submitLogin}>
                <label className="input-wrap">
                  <span className="field-icon">
                    <MailIcon />
                  </span>
                  <input
                    type="text"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    placeholder="Email or Phone Number"
                    aria-label="Email or Phone Number"
                  />
                </label>

                <label className="input-wrap">
                  <span className="field-icon">
                    <LockIcon />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Password"
                    aria-label="Password"
                  />
                  <button
                    type="button"
                    className="visibility-button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <span className="vis-desktop">{showPassword ? <EyeOffIcon /> : <EyeIcon />}</span>
                    <span className="vis-mobile">{showPassword ? <EyeIcon /> : <EyeOffIcon />}</span>
                  </button>
                </label>

                <div className="form-options">
                  <label className="remember-option">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(event) => {
                        setRemember(event.target.checked)
                        setAuthRemember(event.target.checked)
                      }}
                    />
                    <span className="custom-checkbox" aria-hidden="true">
                      <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                        <path d="M2.6 7.4 5.6 10.4 11.4 3.8" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                    <span>Remember me</span>
                  </label>

                  <button type="button" className="text-button" onClick={() => goToView('forgot')}>
                    Forgot password?
                  </button>
                </div>

                <button type="submit" className="primary-button" disabled={busy}>
                  <SignInArrowIcon className="submit-icon" />
                  <span>{busy ? 'Please wait…' : 'Sign In'}</span>
                </button>
              </form>

              {message && <p className="auth-notice" role="status">{message}</p>}

              <div className="or-divider">
                <span />
                <abbr>OR</abbr>
                <span />
              </div>

              <div className="provider-buttons">
                <button className="provider-button" type="button" onClick={continueWithGoogle} disabled={busy}>
                  <GoogleLogo className="provider-logo" />
                  <span>Continue with Google</span>
                </button>
              </div>

              <p className="switch-auth">
                Don&apos;t have an account?{' '}
                <button type="button" className="text-button" onClick={() => goToView('signup')}>
                  Sign Up
                </button>
              </p>
            </>
          )}

          {/* ==================== CREATE ACCOUNT VIEW (Real External Labels!) ==================== */}
          {isSignup && (
            <>
              <h2 className="auth-heading auth-heading--compact">Create Your Account</h2>
              <p className="auth-subtitle auth-subtitle--compact">
                Join STRIZH Orders and grow your business today
              </p>

              <form className="auth-form auth-form--signup" onSubmit={submitSignup}>
                <div className="reg-two-col">
                  <div className="field-group">
                    <label className="field-label" htmlFor="reg-business">Business Name</label>
                    <div className="input-wrap input-wrap--reg">
                      <span className="field-icon">
                        <StoreIcon />
                      </span>
                      <input
                        id="reg-business"
                        type="text"
                        autoComplete="organization"
                        required
                        value={businessName}
                        onChange={(event) => setBusinessName(event.target.value)}
                        placeholder="e.g. Sarah Fashion Store"
                      />
                    </div>
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="reg-fullname">Full Name</label>
                    <div className="input-wrap input-wrap--reg">
                      <span className="field-icon">
                        <UserIcon />
                      </span>
                      <input
                        id="reg-fullname"
                        type="text"
                        autoComplete="name"
                        required
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                        placeholder="e.g. Sarah Kate"
                      />
                    </div>
                  </div>
                </div>

                <div className="reg-two-col">
                  <div className="field-group">
                    <label className="field-label" htmlFor="reg-email">Email Address</label>
                    <div className="input-wrap input-wrap--reg">
                      <span className="field-icon">
                        <MailIcon />
                      </span>
                      <input
                        id="reg-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={signupEmail}
                        onChange={(event) => setSignupEmail(event.target.value)}
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="reg-phone">Phone Number</label>
                    <div className="input-wrap input-wrap--reg">
                      <span className="field-icon">
                        <PhoneIcon />
                      </span>
                      <input
                        id="reg-phone"
                        type="tel"
                        autoComplete="tel"
                        value={signupPhone}
                        onChange={(event) => setSignupPhone(event.target.value)}
                        placeholder="+256 700 123456"
                      />
                    </div>
                  </div>
                </div>

                <div className="reg-two-col">
                  <div className="field-group">
                    <label className="field-label" htmlFor="reg-password">Password</label>
                    <div className="input-wrap input-wrap--reg">
                      <span className="field-icon">
                        <LockIcon />
                      </span>
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Create a strong password"
                      />
                      <button
                        type="button"
                        className="visibility-button"
                        onClick={() => setShowPassword((shown) => !shown)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeIcon /> : <EyeOffIcon />}
                      </button>
                    </div>
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="reg-confirm">Confirm Password</label>
                    <div className="input-wrap input-wrap--reg">
                      <span className="field-icon">
                        <LockIcon />
                      </span>
                      <input
                        id="reg-confirm"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        placeholder="Confirm your password"
                      />
                      <button
                        type="button"
                        className="visibility-button"
                        onClick={() => setShowConfirmPassword((shown) => !shown)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      >
                        {showConfirmPassword ? <EyeIcon /> : <EyeOffIcon />}
                      </button>
                    </div>
                  </div>
                </div>

                <label className="terms-option">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(event) => setAgreeTerms(event.target.checked)}
                  />
                  <span className="custom-checkbox" aria-hidden="true">
                    <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                      <path d="M2.6 7.4 5.6 10.4 11.4 3.8" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <span className="terms-copy">
                    I agree to the{' '}
                    <button
                      type="button"
                      className="inline-link inline-link-btn"
                      onClick={(event) => {
                        event.preventDefault()
                        setLegalDoc('terms')
                      }}
                    >
                      Terms of Service
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      className="inline-link inline-link-btn"
                      onClick={(event) => {
                        event.preventDefault()
                        setLegalDoc('privacy')
                      }}
                    >
                      Privacy Policy
                    </button>
                  </span>
                </label>

                <button type="submit" className="primary-button primary-button--compact" disabled={busy}>
                  <UserPlusIcon className="submit-icon" />
                  <span>{busy ? 'Please wait…' : 'Create Account'}</span>
                </button>
              </form>

              {message && <p className="auth-notice" role="status">{message}</p>}

              <div className="or-divider or-divider--compact">
                <span />
                <abbr>OR</abbr>
                <span />
              </div>

              <button className="provider-button provider-button--compact" type="button" onClick={continueWithGoogle} disabled={busy}>
                <GoogleLogo className="provider-logo" />
                <span>Continue with Google</span>
              </button>

              <p className="switch-auth switch-auth--compact">
                Already have an account?{' '}
                <button type="button" className="text-button text-button--underline" onClick={() => goToView('login')}>
                  Sign In
                </button>
              </p>
            </>
          )}

          {/* ==================== FORGOT PASSWORD VIEW ==================== */}
          {isForgot && (
            <>
              <h2 className="auth-heading">Forgot Password?</h2>
              <p className="auth-subtitle auth-subtitle--forgot">
                No worries! Enter your email or phone number and we&apos;ll send you a reset link.
              </p>

              <div className="auth-illustration-wrap">
                <ForgotPasswordIllustration className="forgot-illustration" />
              </div>

              <form className="auth-form" onSubmit={requestPasswordReset}>
                <div className="field-group">
                  <label className="field-label" htmlFor="forgot-identifier">Email or Phone Number</label>
                  <div className="input-wrap">
                    <span className="field-icon">
                      <MailIcon />
                    </span>
                    <input
                      id="forgot-identifier"
                      type="text"
                      autoComplete="username"
                      required
                      value={identifier}
                      onChange={(event) => setIdentifier(event.target.value)}
                      placeholder="you@example.com or +256700123456"
                    />
                  </div>
                </div>

                <button type="submit" className="primary-button" disabled={busy}>
                  <SendPlaneIcon className="submit-icon" />
                  <span>{busy ? 'Sending…' : 'Send Reset Link'}</span>
                </button>
              </form>

              {message && <p className="auth-notice" role="status">{message}</p>}

              <div className="or-divider">
                <span />
                <abbr>OR</abbr>
                <span />
              </div>

              <button type="button" className="provider-button" onClick={() => goToView('login')}>
                <ArrowLeftIcon />
                <span>Back to Sign In</span>
              </button>
            </>
          )}

          {/* ==================== RESET LINK SENT VIEW ==================== */}
          {isResetSent && (
            <div className="reset-sent-stack">
              <div className="auth-illustration-wrap auth-illustration-wrap--sent">
                <ResetSentIllustration className="reset-sent-illustration" />
              </div>

              <h2 className="auth-heading">Reset Link Sent!</h2>
              <p className="auth-subtitle auth-subtitle--sent">
                We&apos;ve sent a password reset link to your email address.
              </p>

              <div className="inbox-callout">
                <span className="inbox-callout-icon">
                  <MailIcon />
                </span>
                <p>Check your inbox and click the link to reset your password.</p>
              </div>

              <p className="spam-note">If you don&apos;t see the email, check your spam folder.</p>

              <button type="button" className="primary-button" onClick={() => goToView('login')}>
                <ArrowLeftIcon />
                <span>Back to Sign In</span>
              </button>
            </div>
          )}

          {/* ==================== OTP VERIFY VIEW (6-Digit OTP + Countdown + Resend) ==================== */}
          {view === 'verify' && (
            <>
              <h2 className="auth-heading">Verify your account</h2>
              <p className="auth-subtitle">
                Enter the 6-digit code sent to <strong>{verification?.identifier || 'your contact'}</strong>
              </p>

              <form className="auth-form" onSubmit={verifyCode}>
                <div className="field-group">
                  <label className="field-label" htmlFor="otp-code-input">6-Digit OTP Code</label>
                  <div className="input-wrap">
                    <span className="field-icon">
                      <HashIcon />
                    </span>
                    <input
                      id="otp-code-input"
                      inputMode="numeric"
                      maxLength={6}
                      pattern="[0-9]{6}"
                      autoComplete="one-time-code"
                      required
                      value={code}
                      onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="otp-input-digits"
                    />
                  </div>
                </div>

                <button type="submit" className="primary-button" disabled={busy || code.length < 6}>
                  <span>{busy ? 'Verifying…' : 'Verify Code'}</span>
                </button>

                <div className="otp-footer-row">
                  <button
                    type="button"
                    className="text-button"
                    disabled={busy || otpCooldown > 0}
                    onClick={resendOtpCode}
                  >
                    {otpCooldown > 0 ? `Resend OTP in ${otpCooldown}s` : 'Resend OTP'}
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => goToView(verification?.type === 'recovery' ? 'forgot' : 'signup')}
                  >
                    Change email / phone
                  </button>
                </div>
              </form>

              {message && <p className="auth-notice" role="status">{message}</p>}
            </>
          )}

          {/* ==================== SET NEW PASSWORD VIEW ==================== */}
          {view === 'reset' && (
            <>
              <h2 className="auth-heading">Set a new password</h2>
              <p className="auth-subtitle">Choose a secure password for your account</p>

              <form className="auth-form" onSubmit={saveNewPassword}>
                <label className="input-wrap">
                  <span className="field-icon">
                    <LockIcon />
                  </span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="New password"
                    aria-label="New password"
                  />
                </label>
                <label className="input-wrap">
                  <span className="field-icon">
                    <LockIcon />
                  </span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Confirm new password"
                    aria-label="Confirm new password"
                  />
                </label>
                <button type="submit" className="primary-button" disabled={busy}>
                  <span>{busy ? 'Please wait…' : 'Update password'}</span>
                </button>
              </form>

              {message && <p className="auth-notice" role="status">{message}</p>}
            </>
          )}
        </div>

        <BottomWaveBanner className="mobile-bottom-waves" />
      </section>
    </main>
  )
}

export default App
