import { useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { setAuthRemember, supabase } from './lib/supabase'
import { BrandPanel } from './components/BrandPanel'
import { Dashboard } from './components/Dashboard'
import { LegalPage, type LegalDocType } from './components/LegalModal'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleEmeraldIcon,
  EyeIcon,
  EyeOffIcon,
  GoogleLogo,
  HashIcon,
  HomeNavIcon,
  InfoCircleBlueIcon,
  InfoNavIcon,
  LaptopHubIllustration,
  LikyCoderLogoMark,
  LockIcon,
  MailIcon,
  MoonIcon,
  ResetEnvelopeIllustration,
  SecurityShieldIllustration,
  SendPlaneIcon,
  ShieldCheckSmallIcon,
  SignInArrowIcon,
  StarNavIcon,
  SunIcon,
  SupportNavIcon,
  UserIcon,
  UserPlusIcon,
} from './components/Icons'

type AuthView = 'login' | 'signup' | 'forgot' | 'reset-sent' | 'verify' | 'reset' | 'dashboard'
type Verification = { email: string; type: 'signup' | 'recovery' }
type NavModal = 'features' | 'about' | 'support' | null

function getInitialScreen(): AuthView {
  if (typeof window === 'undefined') return 'login'
  const screen = new URLSearchParams(window.location.search).get('screen')
  if (screen === 'dashboard') return 'dashboard'
  if (screen === 'signup') return 'signup'
  if (screen === 'forgot') return 'forgot'
  if (screen === 'reset-sent') return 'reset-sent'
  if (screen === 'verify') return 'verify'
  if (screen === 'reset') return 'reset'
  return 'login'
}

function formatFooterClock(date: Date): string {
  const monthDayYear = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${monthDayYear} • ${hh}:${mm}`
}

function App() {
  const [view, setView] = useState<AuthView>(getInitialScreen)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return localStorage.getItem('likycoder_theme') === 'dark'
  })
  const [nowText, setNowText] = useState<string>(() => formatFooterClock(new Date()))
  const [navModal, setNavModal] = useState<NavModal>(null)

  const [user, setUser] = useState<User | null>(null)
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [code, setCode] = useState('')
  const [otpCooldown, setOtpCooldown] = useState(0)
  const [remember, setRemember] = useState(true)
  const [agreeTerms, setAgreeTerms] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'error' | 'info' | 'success'; text: string } | null>(null)
  const [verification, setVerification] = useState<Verification | null>(null)
  const [legalDoc, setLegalDoc] = useState<LegalDocType | null>(() => {
    if (typeof window === 'undefined') return null
    const screen = new URLSearchParams(window.location.search).get('screen')
    if (screen === 'terms') return 'terms'
    if (screen === 'privacy') return 'privacy'
    return null
  })

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    localStorage.setItem('likycoder_theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  useEffect(() => {
    const id = window.setInterval(() => setNowText(formatFooterClock(new Date())), 30_000)
    return () => window.clearInterval(id)
  }, [])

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
      typeof window !== 'undefined' && Boolean(new URLSearchParams(window.location.search).get('screen'))

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      const sessionUser = data.session?.user ?? null
      setUser(sessionUser)
      if (sessionUser && !hasExplicitScreen) {
        setView('dashboard')
      }
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null
      setUser(nextUser)
      if (event === 'PASSWORD_RECOVERY') {
        setView('reset')
      } else if (nextUser && event === 'SIGNED_IN') {
        setView('dashboard')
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
    setNotice(null)
    setCode('')
  }

  function goToView(next: AuthView) {
    setView(next)
    setNavModal(null)
    resetNotice()
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    if (!supabase) {
      setNotice({ kind: 'error', text: 'Supabase is not configured. Check your environment keys.' })
      return
    }
    const targetEmail = email.trim()
    if (!targetEmail) {
      setNotice({ kind: 'error', text: 'Enter your email address to sign in.' })
      return
    }
    setBusy(true)
    try {
      setAuthRemember(remember)
      const { error } = await supabase.auth.signInWithPassword({ email: targetEmail, password })
      if (error) throw error
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to complete sign-in.' })
    } finally {
      setBusy(false)
    }
  }

  async function submitSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    if (!agreeTerms) {
      setNotice({ kind: 'error', text: 'Please agree to the Terms of Service and Privacy Policy to continue.' })
      return
    }
    if (password.length < 8) {
      setNotice({ kind: 'error', text: 'Use a password with at least 8 characters.' })
      return
    }
    if (password !== confirmPassword) {
      setNotice({ kind: 'error', text: 'The passwords do not match.' })
      return
    }
    if (!supabase) {
      setNotice({ kind: 'error', text: 'Supabase is not configured. Check your environment keys.' })
      return
    }
    const targetEmail = email.trim()
    setBusy(true)
    try {
      const { data, error } = await supabase.auth.signUp({
        email: targetEmail,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { full_name: fullName.trim() },
        },
      })
      if (error) throw error
      if (data.session) {
        setView('dashboard')
        return
      }
      setVerification({ email: targetEmail, type: 'signup' })
      setOtpCooldown(60)
      setView('verify')
      setNotice({ kind: 'info', text: `We sent a 6-digit verification code to ${targetEmail}.` })
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Unable to create your account.' })
    } finally {
      setBusy(false)
    }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    const targetEmail = email.trim()
    if (!targetEmail || !targetEmail.includes('@')) {
      setNotice({ kind: 'error', text: 'Please enter a valid email address.' })
      return
    }
    if (!supabase) {
      setNotice({ kind: 'error', text: 'Supabase is not configured. Check your environment keys.' })
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
      redirectTo: window.location.origin,
    })
    setBusy(false)
    if (error) {
      setNotice({ kind: 'error', text: error.message })
    } else {
      setVerification({ email: targetEmail, type: 'recovery' })
      setOtpCooldown(60)
      setView('reset-sent')
    }
  }

  async function verifyEmailOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    if (!supabase || !verification) return
    setBusy(true)
    const { error } = await supabase.auth.verifyOtp({
      email: verification.email,
      token: code.trim(),
      type: verification.type === 'recovery' ? 'recovery' : 'signup',
    })
    setBusy(false)
    if (error) {
      setNotice({ kind: 'error', text: error.message })
    } else if (verification.type === 'recovery') {
      setView('reset')
      setNotice({ kind: 'success', text: 'Code verified. Choose your new password below.' })
    } else {
      setView('dashboard')
      setNotice({ kind: 'success', text: 'Your email has been verified!' })
    }
  }

  async function resendOtpCode() {
    if (!supabase || !verification || otpCooldown > 0) return
    setBusy(true)
    const result =
      verification.type === 'recovery'
        ? await supabase.auth.resetPasswordForEmail(verification.email, { redirectTo: window.location.origin })
        : await supabase.auth.resend({ type: 'signup', email: verification.email })
    setBusy(false)
    if (result.error) {
      setNotice({ kind: 'error', text: result.error.message })
    } else {
      setOtpCooldown(60)
      setNotice({ kind: 'info', text: `A fresh 6-digit code was sent to ${verification.email}.` })
    }
  }

  async function saveNewPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    resetNotice()
    if (!supabase) return
    if (password.length < 8) {
      setNotice({ kind: 'error', text: 'Use a password with at least 8 characters.' })
      return
    }
    if (password !== confirmPassword) {
      setNotice({ kind: 'error', text: 'The passwords do not match.' })
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) {
      setNotice({ kind: 'error', text: error.message })
    } else {
      setPassword('')
      setConfirmPassword('')
      setView('dashboard')
      setNotice({ kind: 'success', text: 'Your password has been updated.' })
    }
  }

  async function continueWithGoogle() {
    resetNotice()
    if (!supabase) {
      setNotice({ kind: 'error', text: 'Supabase is not configured. Check your environment keys.' })
      return
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setNotice({ kind: 'error', text: error.message })
  }

  async function signOut() {
    await supabase?.auth.signOut()
    setUser(null)
    setPassword('')
    setConfirmPassword('')
    goToView('login')
  }

  if (legalDoc) {
    return <LegalPage doc={legalDoc} onChangeDoc={setLegalDoc} onBack={() => setLegalDoc(null)} />
  }

  if (view === 'dashboard') {
    return (
      <Dashboard
        user={user}
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((prev) => !prev)}
        onSignOut={signOut}
      />
    )
  }

  const isLogin = view === 'login'
  const isSignup = view === 'signup'
  const isForgot = view === 'forgot'
  const isResetSent = view === 'reset-sent'
  const isVerify = view === 'verify'
  const isReset = view === 'reset'

  return (
    <div className="hub-page" data-view={view}>
      {/* Ambient background graphics matching both reference designs */}
      <div className="hub-bg-decor" aria-hidden="true">
        <span className="hub-beam hub-beam-1" />
        <span className="hub-beam hub-beam-2" />
        <span className="hub-dot-grid hub-dot-grid-top" />
        <span className="hub-dot-grid hub-dot-grid-left" />
        <span className="hub-dot-grid hub-dot-grid-right" />

        {/* Desktop bottom-left royal blue diagonal corner */}
        <div className="hub-corner-ribbon">
          <ShieldCheckSmallIcon />
          <span>Your data, your control.</span>
        </div>

        {/* Bottom sweeping blue-cyan-emerald wave */}
        <svg className="hub-bottom-wave" viewBox="0 0 1440 220" preserveAspectRatio="none">
          <defs>
            <linearGradient id="hub-wave-grad-1" x1="0" y1="60" x2="1440" y2="180" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0a5be6" />
              <stop offset="48%" stopColor="#0e88f8" />
              <stop offset="82%" stopColor="#14b8e6" />
              <stop offset="100%" stopColor="#14c87c" />
            </linearGradient>
            <linearGradient id="hub-wave-grad-2" x1="0" y1="90" x2="1440" y2="210" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0744b8" />
              <stop offset="60%" stopColor="#0a71e0" />
              <stop offset="100%" stopColor="#0992c8" />
            </linearGradient>
          </defs>
          <path
            d="M0 110 C 260 190, 560 205, 920 170 C 1180 145, 1340 86, 1440 34 L 1440 220 L 0 220 Z"
            fill="url(#hub-wave-grad-1)"
            opacity="0.92"
          />
          <path
            d="M0 148 C 320 208, 690 212, 1060 176 C 1260 156, 1380 110, 1440 72 L 1440 220 L 0 220 Z"
            fill="url(#hub-wave-grad-2)"
          />
        </svg>
      </div>

      {/* Desktop Top Navigation Bar (Image 2) */}
      <header className="hub-topbar">
        <div className="hub-topbar-inner">
          <button type="button" className="hub-brand-btn" onClick={() => goToView('login')}>
            <LikyCoderLogoMark className="hub-logo-svg" />
            <span className="hub-wordmark">
              <span className="hub-wordmark-top">likyCoder</span>
              <span className="hub-wordmark-sub">Personal Hub</span>
            </span>
          </button>

          <nav className="hub-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={`hub-nav-link ${navModal === null ? 'hub-nav-link--active' : ''}`}
              onClick={() => setNavModal(null)}
            >
              <HomeNavIcon />
              <span>Home</span>
            </button>
            <button
              type="button"
              className={`hub-nav-link ${navModal === 'features' ? 'hub-nav-link--active' : ''}`}
              onClick={() => setNavModal((curr) => (curr === 'features' ? null : 'features'))}
            >
              <StarNavIcon />
              <span>Features</span>
            </button>
            <button
              type="button"
              className={`hub-nav-link ${navModal === 'about' ? 'hub-nav-link--active' : ''}`}
              onClick={() => setNavModal((curr) => (curr === 'about' ? null : 'about'))}
            >
              <InfoNavIcon />
              <span>About</span>
            </button>
            <button
              type="button"
              className={`hub-nav-link ${navModal === 'support' ? 'hub-nav-link--active' : ''}`}
              onClick={() => setNavModal((curr) => (curr === 'support' ? null : 'support'))}
            >
              <SupportNavIcon />
              <span>Support</span>
            </button>

            <button
              type="button"
              className="hub-theme-toggle"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <span className={`theme-knob ${!darkMode ? 'theme-knob--active' : ''}`}>
                <SunIcon />
              </span>
              <span className={`theme-knob ${darkMode ? 'theme-knob--active' : ''}`}>
                <MoonIcon />
              </span>
            </button>
          </nav>
        </div>
      </header>

      {/* Mobile Compact Header + Contextual 3D Illustration (Image 1) */}
      <div className="mobile-hub-header">
        <div className="mobile-theme-wrap">
          <button
            type="button"
            className="hub-theme-toggle hub-theme-toggle--sm"
            onClick={() => setDarkMode((prev) => !prev)}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <span className={`theme-knob ${!darkMode ? 'theme-knob--active' : ''}`}>
              <SunIcon />
            </span>
            <span className={`theme-knob ${darkMode ? 'theme-knob--active' : ''}`}>
              <MoonIcon />
            </span>
          </button>
        </div>

        <button type="button" className="mobile-brand-lockup" onClick={() => goToView('login')}>
          <LikyCoderLogoMark className="mobile-logo-svg" />
          <span className="hub-wordmark">
            <span className="hub-wordmark-top">likyCoder</span>
            <span className="hub-wordmark-sub">Personal Hub</span>
          </span>
        </button>

        <div className="mobile-tagline-row">
          <span className="mobile-tagline-line" aria-hidden="true" />
          <p className="mobile-tagline">Connect • Automate • Grow</p>
          <span className="mobile-tagline-line" aria-hidden="true" />
        </div>

        <div className="mobile-illus-slot">
          {isLogin && <LaptopHubIllustration className="mobile-laptop-illus" />}
          {isSignup && <SecurityShieldIllustration />}
          {(isForgot || isResetSent || isVerify || isReset) && <ResetEnvelopeIllustration />}
        </div>
      </div>

      {/* Main Content Grid: Desktop Left Hero + Floating Auth Card */}
      <main className="hub-main">
        <div className="hub-grid">
          <BrandPanel />

          <section className="auth-column" aria-label="Authentication">
            <div className={`auth-card auth-card--${view}`} key={view}>
              {/* ==================== SIGN IN ==================== */}
              {isLogin && (
                <>
                  <header className="auth-card-header">
                    <h2 className="auth-title">
                      Welcome Back! <span className="wave-emoji" aria-hidden="true">👋</span>
                    </h2>
                    <p className="auth-subtitle auth-subtitle--desktop">
                      Sign in to your <strong>likyCoder Personal Hub</strong> account
                    </p>
                    <p className="auth-subtitle auth-subtitle--mobile">
                      Sign in to manage your Telegram and WhatsApp from one powerful hub.
                    </p>
                  </header>

                  <form className="auth-form" onSubmit={submitLogin}>
                    <div className="field-block">
                      <label className="field-label-row" htmlFor="login-email">
                        <span className="field-label-icon">
                          <MailIcon />
                        </span>
                        <span>Email Address</span>
                      </label>
                      <div className="input-shell">
                        <span className="input-mobile-icon">
                          <MailIcon />
                        </span>
                        <input
                          id="login-email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          placeholder="Enter your email address"
                          aria-label="Email Address"
                        />
                      </div>
                    </div>

                    <div className="field-block">
                      <label className="field-label-row" htmlFor="login-password">
                        <span className="field-label-icon">
                          <LockIcon />
                        </span>
                        <span>Password</span>
                      </label>
                      <div className="input-shell">
                        <span className="input-mobile-icon">
                          <LockIcon />
                        </span>
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          placeholder="Enter your password"
                          aria-label="Password"
                        />
                        <button
                          type="button"
                          className="eye-btn"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeIcon /> : <EyeOffIcon />}
                        </button>
                      </div>
                    </div>

                    <div className="form-meta-row">
                      <label className="check-control">
                        <input
                          type="checkbox"
                          checked={remember}
                          onChange={(event) => {
                            setRemember(event.target.checked)
                            setAuthRemember(event.target.checked)
                          }}
                        />
                        <span className="check-box" aria-hidden="true">
                          <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                            <path d="M2.6 7.4 5.6 10.4 11.4 3.8" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <span>Remember me</span>
                      </label>

                      <button type="button" className="link-btn" onClick={() => goToView('forgot')}>
                        Forgot password?
                      </button>
                    </div>

                    <button type="submit" className="cta-primary" disabled={busy}>
                      <SignInArrowIcon />
                      <span>{busy ? 'Signing in…' : 'Sign In'}</span>
                    </button>
                  </form>

                  {notice && (
                    <p className={`auth-alert auth-alert--${notice.kind}`} role="status">
                      {notice.text}
                    </p>
                  )}

                  <div className="or-sep">
                    <span />
                    <em>or</em>
                    <span />
                  </div>

                  <button type="button" className="cta-google" onClick={continueWithGoogle} disabled={busy}>
                    <GoogleLogo />
                    <span>Continue with Google</span>
                  </button>

                  <p className="card-footer-switch">
                    Don&apos;t have an account?{' '}
                    <button type="button" className="link-arrow-btn" onClick={() => goToView('signup')}>
                      <span>Create Account</span>
                      <ArrowRightIcon />
                    </button>
                  </p>
                </>
              )}

              {/* ==================== CREATE ACCOUNT ==================== */}
              {isSignup && (
                <>
                  <header className="auth-card-header">
                    <h2 className="auth-title">Create Your Account</h2>
                    <p className="auth-subtitle">
                      Join likyCoder Personal Hub and take control of your messaging.
                    </p>
                  </header>

                  <form className="auth-form auth-form--compact" onSubmit={submitSignup}>
                    <div className="signup-field-row">
                      <span className="signup-side-icon">
                        <UserIcon />
                      </span>
                      <div className="signup-field-inner">
                        <label className="signup-label" htmlFor="signup-name">Full Name</label>
                        <div className="input-shell input-shell--sm">
                          <input
                            id="signup-name"
                            type="text"
                            autoComplete="name"
                            required
                            value={fullName}
                            onChange={(event) => setFullName(event.target.value)}
                            placeholder="Enter your full name"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="signup-field-row">
                      <span className="signup-side-icon">
                        <MailIcon />
                      </span>
                      <div className="signup-field-inner">
                        <label className="signup-label" htmlFor="signup-email">Email Address</label>
                        <div className="input-shell input-shell--sm">
                          <input
                            id="signup-email"
                            type="email"
                            autoComplete="email"
                            required
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            placeholder="Enter your email address"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="signup-field-row">
                      <span className="signup-side-icon">
                        <LockIcon />
                      </span>
                      <div className="signup-field-inner">
                        <label className="signup-label" htmlFor="signup-password">Password</label>
                        <div className="input-shell input-shell--sm">
                          <input
                            id="signup-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            placeholder="Create a strong password"
                          />
                          <button
                            type="button"
                            className="eye-btn"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeIcon /> : <EyeOffIcon />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="signup-field-row">
                      <span className="signup-side-icon">
                        <LockIcon />
                      </span>
                      <div className="signup-field-inner">
                        <label className="signup-label" htmlFor="signup-confirm">Confirm Password</label>
                        <div className="input-shell input-shell--sm">
                          <input
                            id="signup-confirm"
                            type={showConfirmPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            required
                            value={confirmPassword}
                            onChange={(event) => setConfirmPassword(event.target.value)}
                            placeholder="Confirm your password"
                          />
                          <button
                            type="button"
                            className="eye-btn"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          >
                            {showConfirmPassword ? <EyeIcon /> : <EyeOffIcon />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button type="submit" className="cta-primary" disabled={busy}>
                      <UserPlusIcon />
                      <span>{busy ? 'Creating Account…' : 'Create Account'}</span>
                    </button>

                    <label className="check-control check-control--terms">
                      <input
                        type="checkbox"
                        checked={agreeTerms}
                        onChange={(event) => setAgreeTerms(event.target.checked)}
                      />
                      <span className="check-box" aria-hidden="true">
                        <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                          <path d="M2.6 7.4 5.6 10.4 11.4 3.8" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                      <span className="terms-text">
                        I agree to the{' '}
                        <button
                          type="button"
                          className="inline-legal-link"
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
                          className="inline-legal-link"
                          onClick={(event) => {
                            event.preventDefault()
                            setLegalDoc('privacy')
                          }}
                        >
                          Privacy Policy
                        </button>
                      </span>
                    </label>
                  </form>

                  {notice && (
                    <p className={`auth-alert auth-alert--${notice.kind}`} role="status">
                      {notice.text}
                    </p>
                  )}

                  <p className="card-footer-switch">
                    Already have an account?{' '}
                    <button type="button" className="link-arrow-btn" onClick={() => goToView('login')}>
                      <span>Sign in</span>
                      <ArrowRightIcon />
                    </button>
                  </p>
                </>
              )}

              {/* ==================== RESET YOUR PASSWORD (Image 1 Right) ==================== */}
              {isForgot && (
                <>
                  <header className="auth-card-header">
                    <h2 className="auth-title">Reset Your Password</h2>
                    <p className="auth-subtitle">
                      Enter your email address and we&apos;ll send you a link to reset your password.
                    </p>
                  </header>

                  <form className="auth-form" onSubmit={requestPasswordReset}>
                    <div className="input-shell input-shell--always-icon">
                      <span className="input-lead-icon">
                        <MailIcon />
                      </span>
                      <input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="Enter your email address"
                        aria-label="Email Address"
                      />
                    </div>

                    <button type="submit" className="cta-primary" disabled={busy}>
                      <SendPlaneIcon />
                      <span>{busy ? 'Sending…' : 'Send Reset Link'}</span>
                    </button>
                  </form>

                  {notice && (
                    <p className={`auth-alert auth-alert--${notice.kind}`} role="status">
                      {notice.text}
                    </p>
                  )}

                  <div className="info-callout">
                    <span className="info-callout-icon">
                      <InfoCircleBlueIcon />
                    </span>
                    <p>Check your inbox and follow the link to reset your password.</p>
                  </div>

                  <p className="card-footer-switch">
                    <button type="button" className="link-arrow-btn" onClick={() => goToView('login')}>
                      <span>Back to Sign In</span>
                      <ArrowLeftIcon />
                    </button>
                  </p>
                </>
              )}

              {/* ==================== RESET LINK SENT ==================== */}
              {isResetSent && (
                <div className="state-stack">
                  <CheckCircleEmeraldIcon className="state-check-icon" />
                  <h2 className="auth-title">Reset Link Sent!</h2>
                  <p className="auth-subtitle">
                    We sent a password reset link and code to <strong>{verification?.email || email}</strong>.
                  </p>

                  <div className="info-callout">
                    <span className="info-callout-icon">
                      <InfoCircleBlueIcon />
                    </span>
                    <p>Check your inbox (and spam folder) and follow the link, or enter the 6-digit code.</p>
                  </div>

                  <button
                    type="button"
                    className="cta-primary"
                    onClick={() => {
                      resetNotice()
                      setView('verify')
                    }}
                  >
                    <HashIcon />
                    <span>Enter 6-Digit Reset Code</span>
                  </button>

                  <p className="card-footer-switch">
                    <button type="button" className="link-arrow-btn" onClick={() => goToView('login')}>
                      <span>Back to Sign In</span>
                      <ArrowLeftIcon />
                    </button>
                  </p>
                </div>
              )}

              {/* ==================== EMAIL OTP VERIFICATION ==================== */}
              {isVerify && (
                <>
                  <header className="auth-card-header">
                    <h2 className="auth-title">
                      {verification?.type === 'recovery' ? 'Enter Reset Code' : 'Verify Your Email'}
                    </h2>
                    <p className="auth-subtitle">
                      Enter the 6-digit code sent to <strong>{verification?.email || email || 'your email'}</strong>
                    </p>
                  </header>

                  <form className="auth-form" onSubmit={verifyEmailOtp}>
                    <div className="field-block">
                      <label className="field-label-row" htmlFor="otp-input">
                        <span className="field-label-icon">
                          <HashIcon />
                        </span>
                        <span>6-Digit Verification Code</span>
                      </label>
                      <div className="input-shell input-shell--always-icon">
                        <span className="input-lead-icon">
                          <HashIcon />
                        </span>
                        <input
                          id="otp-input"
                          inputMode="numeric"
                          maxLength={6}
                          pattern="[0-9]{6}"
                          autoComplete="one-time-code"
                          required
                          value={code}
                          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="000000"
                          className="otp-code-field"
                        />
                      </div>
                    </div>

                    <button type="submit" className="cta-primary" disabled={busy || code.length < 6}>
                      <span>{busy ? 'Verifying…' : 'Verify Code'}</span>
                    </button>

                    <div className="form-meta-row">
                      <button
                        type="button"
                        className="link-btn"
                        disabled={busy || otpCooldown > 0}
                        onClick={resendOtpCode}
                      >
                        {otpCooldown > 0 ? `Resend code in ${otpCooldown}s` : 'Resend OTP code'}
                      </button>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => goToView(verification?.type === 'recovery' ? 'forgot' : 'signup')}
                      >
                        Change email
                      </button>
                    </div>
                  </form>

                  {notice && (
                    <p className={`auth-alert auth-alert--${notice.kind}`} role="status">
                      {notice.text}
                    </p>
                  )}
                </>
              )}

              {/* ==================== SET NEW PASSWORD ==================== */}
              {isReset && (
                <>
                  <header className="auth-card-header">
                    <h2 className="auth-title">Set a New Password</h2>
                    <p className="auth-subtitle">Choose a strong password for your likyCoder Personal Hub account.</p>
                  </header>

                  <form className="auth-form" onSubmit={saveNewPassword}>
                    <div className="field-block">
                      <label className="field-label-row" htmlFor="new-password">
                        <span className="field-label-icon">
                          <LockIcon />
                        </span>
                        <span>New Password</span>
                      </label>
                      <div className="input-shell">
                        <input
                          id="new-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          placeholder="Minimum 8 characters"
                        />
                        <button
                          type="button"
                          className="eye-btn"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeIcon /> : <EyeOffIcon />}
                        </button>
                      </div>
                    </div>

                    <div className="field-block">
                      <label className="field-label-row" htmlFor="confirm-new-password">
                        <span className="field-label-icon">
                          <LockIcon />
                        </span>
                        <span>Confirm Password</span>
                      </label>
                      <div className="input-shell">
                        <input
                          id="confirm-new-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                          placeholder="Re-enter your new password"
                        />
                        <button
                          type="button"
                          className="eye-btn"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        >
                          {showConfirmPassword ? <EyeIcon /> : <EyeOffIcon />}
                        </button>
                      </div>
                    </div>

                    <button type="submit" className="cta-primary" disabled={busy}>
                      <span>{busy ? 'Updating…' : 'Update Password'}</span>
                    </button>
                  </form>

              {notice && (
                <p className={`auth-alert auth-alert--${notice.kind}`} role="status">
                  {notice.text}
                </p>
              )}
            </>
          )}
        </div>
      </section>
        </div>
      </main>

      {/* Lightweight Info Popover for Top Nav (Features / About / Support) */}
      {navModal && (
        <div className="nav-modal-backdrop" onClick={() => setNavModal(null)}>
          <div className="nav-modal-card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="nav-modal-top">
              <h3>
                {navModal === 'features' && 'Platform Features'}
                {navModal === 'about' && 'About likyCoder Personal Hub'}
                {navModal === 'support' && 'Support & Security'}
              </h3>
              <button type="button" className="nav-modal-close" onClick={() => setNavModal(null)} aria-label="Close">
                ×
              </button>
            </div>
            {navModal === 'features' && (
              <ul className="nav-modal-list">
                <li><strong>Telegram Integration:</strong> Connect and manage bots, channels, and personal workflows.</li>
                <li><strong>WhatsApp QR Pairing:</strong> Fast QR session pairing from one unified dashboard.</li>
                <li><strong>AI Assistant (Automatic):</strong> Smart automated replies tailored to your conversations.</li>
                <li><strong>Smart Forwarding:</strong> Route messages cleanly across Telegram &amp; WhatsApp rules.</li>
                <li><strong>Secure &amp; Private:</strong> End-to-end controlled credentials and encrypted auth sessions.</li>
              </ul>
            )}
            {navModal === 'about' && (
              <p className="nav-modal-copy">
                likyCoder Personal Hub brings Telegram and WhatsApp automation together in a single, clean command
                center — built for speed, reliability, and complete control over your personal messaging data.
              </p>
            )}
            {navModal === 'support' && (
              <p className="nav-modal-copy">
                Need help with email OTP verification, password reset, or pairing a device? Use the Reset Your Password
                flow on this page or review our{' '}
                <button
                  type="button"
                  className="inline-legal-link"
                  onClick={() => {
                    setNavModal(null)
                    setLegalDoc('privacy')
                  }}
                >
                  Privacy Policy
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  className="inline-legal-link"
                  onClick={() => {
                    setNavModal(null)
                    setLegalDoc('terms')
                  }}
                >
                  Terms of Service
                </button>
                .
              </p>
            )}
          </div>
        </div>
      )}

      {/* Desktop Bottom Status Footer Bar (Image 2) */}
      <footer className="hub-footer">
        <div className="hub-footer-inner">
          <p className="hub-footer-left">
            <strong>likyCoder Personal Hub</strong>
            <span className="footer-dot">•</span>
            <span>
              Built with <span className="footer-heart" aria-label="love">❤️</span> using modern technologies
            </span>
          </p>

          <div className="hub-footer-right">
            <span className="status-pill">
              <span className="status-dot" aria-hidden="true" />
              <span>System Online</span>
            </span>
            <span className="footer-sep" aria-hidden="true">|</span>
            <span className="footer-clock">{nowText}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
