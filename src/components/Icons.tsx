import { useId } from 'react'

export function MailIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
      <path d="M3.5 6.5 12 12.75 20.5 6.5" />
    </svg>
  )
}

export function LockIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function StoreIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 9.5 5 4.5h14l1.5 5" />
      <path d="M3.5 9.5a2.6 2.6 0 0 0 5.2 0 2.6 2.6 0 0 0 5.3 0 2.6 2.6 0 0 0 5.3 0 2.5 2.5 0 0 0 1.2-.3" />
      <path d="M5 11.5v8h14v-8" />
      <path d="M9.5 19.5v-5h5v5" />
    </svg>
  )
}

export function PhoneIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 16.4v2.7a1.8 1.8 0 0 1-2 1.8 17.8 17.8 0 0 1-7.8-2.8 17.5 17.5 0 0 1-5.4-5.4A17.8 17.8 0 0 1 3 4.9 1.8 1.8 0 0 1 4.8 3h2.7a1.8 1.8 0 0 1 1.8 1.5c.1.9.3 1.7.7 2.5a1.8 1.8 0 0 1-.4 1.9L8.4 10a14.4 14.4 0 0 0 5.4 5.4l1.1-1.1a1.8 1.8 0 0 1 1.9-.4c.8.3 1.7.6 2.6.7A1.8 1.8 0 0 1 21 16.4Z" />
    </svg>
  )
}

export function EyeIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.2 12s3.5-6.2 9.8-6.2S21.8 12 21.8 12s-3.5 6.2-9.8 6.2S2.2 12 2.2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  )
}

export function EyeOffIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.3 0 9.8 7 9.8 7a16.5 16.5 0 0 1-2.66 3.55" />
      <path d="M6.61 6.61A15.8 15.8 0 0 0 2.2 12s3.5 7 9.8 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="3" y1="3" x2="21" y2="21" />
    </svg>
  )
}

export function SignInArrowIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 3.5h6.5a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H10" />
      <path d="M11.5 8.5 15 12l-3.5 3.5" />
      <path d="M3.5 12H15" />
    </svg>
  )
}

export function UserPlusIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9.5" cy="7.5" r="3.6" />
      <path d="M3 19.5c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5" />
      <path d="M19 8.5v6M16 11.5h6" />
    </svg>
  )
}

export function SendPlaneIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21.4 3.4a.9.9 0 0 0-.96-.17L2.8 10.6a.9.9 0 0 0 .06 1.68l6.8 2.4 2.4 6.8a.9.9 0 0 0 1.68.06l7.83-17.2a.9.9 0 0 0-.17-.94ZM10.4 13.3l7.3-6.6-5.2 8.7-2.1-2.1Z" />
    </svg>
  )
}

export function ArrowLeftIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5" />
      <path d="M11 6l-6 6 6 6" />
    </svg>
  )
}

export function ChevronLeftIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 6 8.5 12l6 6" />
    </svg>
  )
}

export function HashIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="4" y1="9" x2="20" y2="9" />
      <line x1="4" y1="15" x2="20" y2="15" />
      <line x1="10" y1="3" x2="8" y2="21" />
      <line x1="16" y1="3" x2="14" y2="21" />
    </svg>
  )
}

export function GoogleLogo({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.09a6.97 6.97 0 0 1 0-4.18V7.07H2.18a11.01 11.01 0 0 0 0 9.86l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z" />
    </svg>
  )
}

export function WhatsAppLogo({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="22" height="22" viewBox="0 0 28 28" aria-hidden="true">
      <path fill="#25D366" d="M14 2.2C7.49 2.2 2.2 7.49 2.2 14c0 2.15.58 4.17 1.6 5.91L2.1 25.9l6.17-1.62A11.73 11.73 0 0 0 14 25.8c6.51 0 11.8-5.29 11.8-11.8S20.51 2.2 14 2.2Z" />
      <path fill="#FFFFFF" d="M19.86 16.82c-.32-.16-1.88-.93-2.17-1.03-.29-.11-.5-.16-.72.16-.21.32-.82 1.03-1.01 1.25-.18.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.89-1.78-2.21-.18-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.18.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55l-.61-.01c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.14 3.08 1.3 3.3c.16.21 2.25 3.43 5.45 4.81.76.33 1.35.53 1.82.67.76.24 1.46.21 2.01.13.61-.09 1.88-.77 2.15-1.51.26-.74.26-1.38.18-1.51-.08-.13-.29-.21-.61-.37Z" />
    </svg>
  )
}

export function CheckBadgeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.2 8.4 6.4 11.6 12.8 4.8" stroke="#04193c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function WalletBadgeIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <rect x="2" y="4.2" width="14" height="9.8" rx="2.2" stroke="#ffffff" strokeWidth="1.65" />
      <path d="M11.6 7.5h4.4v3.2h-4.4a1.6 1.6 0 0 1 0-3.2Z" fill="#1b82f2" stroke="#ffffff" strokeWidth="1.45" />
      <circle cx="11.9" cy="9.1" r="0.75" fill="#ffffff" />
    </svg>
  )
}

export function GrowthBadgeIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path d="M3.2 12.8 7.3 8.6 10.1 11.2 14.8 5.8" stroke="#04193c" strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.3 5.8h3.5v3.5" stroke="#04193c" strokeWidth="2.15" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Exact STRIZH interlocking two-ribbon italicized "S" logo matching Images 2, 3 & 4.
 * Unique gradient IDs per instance so multiple logos on screen never conflict.
 */
export function StrizhLogoMark({ className = '' }: { className?: string }) {
  const uid = useId()
  const blueId = `strizh-blue-${uid}`
  const greenId = `strizh-green-${uid}`

  return (
    <svg className={className} viewBox="0 0 120 96" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={blueId} x1="16" y1="54" x2="106" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1476f5" />
          <stop offset="55%" stopColor="#199cf8" />
          <stop offset="100%" stopColor="#26cdff" />
        </linearGradient>
        <linearGradient id={greenId} x1="14" y1="88" x2="104" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#43f172" />
          <stop offset="52%" stopColor="#19dc8e" />
          <stop offset="100%" stopColor="#10bcc2" />
        </linearGradient>
      </defs>
      {/* Upper blue ribbon: flat top, angled right cut, smooth left C-curve into center */}
      <path
        d="M47 6H110L93.5 24.5H50.5C40.5 24.5 34.5 28.4 34.5 33.4C34.5 38.2 40 41.2 49.5 41.2H65.5L56.5 56.8H43.5C22.5 56.8 12.5 46.8 12.5 32.5C12.5 16.8 25.5 6 47 6Z"
        fill={`url(#${blueId})`}
      />
      {/* Lower green ribbon: exact 180-degree mirrored counterpart */}
      <path
        d="M73 90H10L26.5 71.5H69.5C79.5 71.5 85.5 67.6 85.5 62.6C85.5 57.8 80 54.8 70.5 54.8H54.5L63.5 39.2H76.5C97.5 39.2 107.5 49.2 107.5 63.5C107.5 79.2 94.5 90 73 90Z"
        fill={`url(#${greenId})`}
      />
    </svg>
  )
}

/**
 * Forgot Password? animated illustration (Image 4 Center):
 * Blue rounded envelope + overlapping bright green lock circle + soft cloud blobs + cyan sparks.
 */
export function ForgotPasswordIllustration({ className = '' }: { className?: string }) {
  const uid = useId()
  const envGrad = `fp-env-${uid}`
  const lockGrad = `fp-lock-${uid}`

  return (
    <svg className={className} viewBox="0 0 220 132" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={envGrad} x1="60" y1="22" x2="152" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#268aff" />
          <stop offset="100%" stopColor="#0f64e6" />
        </linearGradient>
        <linearGradient id={lockGrad} x1="126" y1="62" x2="178" y2="114" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#28e58d" />
          <stop offset="100%" stopColor="#0ec46e" />
        </linearGradient>
      </defs>

      {/* Soft floating pastel blue blobs */}
      <g className="illus-float-slow">
        <path
          d="M28 84c-8.5 0-15-5.6-15-13 0-6.6 5.2-11.9 12-12.7 2.2-6.4 8.4-11 15.8-11 7.6 0 13.9 4.8 15.8 11.4 1.3-.3 2.7-.4 4.1-.4 7.3 0 13.3 5.7 13.3 12.8S68 84 60.7 84H28Z"
          fill="#eef4ff"
        />
        <ellipse cx="42" cy="36" rx="14" ry="8" fill="#f3f7ff" />
      </g>

      {/* Subtle shadow under envelope */}
      <ellipse cx="108" cy="112" rx="48" ry="8" fill="#dfe8f7" opacity="0.65" />

      {/* Main blue rounded envelope */}
      <g className="illus-float-med">
        <rect x="58" y="24" width="96" height="68" rx="13" fill={`url(#${envGrad})`} />
        <path
          d="M65 31.5 106 63.5 147 31.5"
          stroke="#ffffff"
          strokeWidth="5.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Overlapping green circular padlock badge */}
        <circle cx="150" cy="86" r="28" fill="#ffffff" />
        <circle cx="150" cy="86" r="24" fill={`url(#${lockGrad})`} />
        <path
          d="M143.2 84.5v-3.8a6.8 6.8 0 0 1 13.6 0v3.8"
          stroke="#ffffff"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <rect x="139.5" y="84.5" width="21" height="15.5" rx="3.8" fill="#ffffff" />
        <circle cx="150" cy="91" r="2.2" fill="#10c56f" />
        <path d="M150 92.2v3.5" stroke="#10c56f" strokeWidth="2.1" strokeLinecap="round" />
      </g>

      {/* 3 cyan accent burst rays on right */}
      <g className="illus-spark-pulse" stroke="#18c7d4" strokeWidth="3.6" strokeLinecap="round">
        <path d="M167 43 176 34" />
        <path d="M174 56 187 55" />
        <path d="M171 69 182 74" />
      </g>
    </svg>
  )
}

/**
 * Reset Link Sent! animated illustration (Image 4 Right):
 * Glowing green checkmark circle with concentric mint halo + 3 emerald accent sparks.
 */
export function ResetSentIllustration({ className = '' }: { className?: string }) {
  const uid = useId()
  const circleGrad = `rs-circle-${uid}`

  return (
    <svg className={className} viewBox="0 0 190 156" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={circleGrad} x1="56" y1="36" x2="134" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1de386" />
          <stop offset="100%" stopColor="#09b865" />
        </linearGradient>
      </defs>

      {/* Soft concentric mint glow rings */}
      <circle className="rs-halo-outer" cx="92" cy="80" r="64" fill="#d8f9e9" opacity="0.52" />
      <circle className="rs-halo-inner" cx="92" cy="80" r="52" fill="#b8f2d6" opacity="0.55" />

      {/* Solid vibrant green check circle */}
      <circle className="rs-core-circle" cx="92" cy="80" r="41" fill={`url(#${circleGrad})`} />
      <path
        className="rs-check-path"
        d="M73 81.5 86 94 112 66.5"
        stroke="#ffffff"
        strokeWidth="7.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* 3 emerald burst sparks top-right */}
      <g className="illus-spark-pulse" stroke="#18cf7d" strokeWidth="3.8" strokeLinecap="round">
        <path d="M141 34 150 25" />
        <path d="M149 48 161 46" />
        <path d="M148 62 158 66" />
      </g>
    </svg>
  )
}

/**
 * Mobile curved dark navy header (Image 4: Create Account, Forgot Password, Reset Link Sent).
 */
export function MobileCurvedHeader({
  showBack,
  onBack,
  greenAccent = false,
}: {
  showBack: boolean
  onBack?: () => void
  greenAccent?: boolean
}) {
  const uid = useId()
  const navyGrad = `mh-navy-${uid}`
  const blueWave = `mh-blue-${uid}`
  const greenWave = `mh-green-${uid}`

  return (
    <header className="mobile-curved-header">
      <svg className="mobile-header-bg" viewBox="0 0 390 132" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={navyGrad} x1="0" y1="0" x2="390" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#021336" />
            <stop offset="55%" stopColor="#06235c" />
            <stop offset="100%" stopColor="#041b48" />
          </linearGradient>
          <linearGradient id={blueWave} x1="0" y1="40" x2="390" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0b4699" />
            <stop offset="60%" stopColor="#0e64c4" />
            <stop offset="100%" stopColor="#074494" />
          </linearGradient>
          <linearGradient id={greenWave} x1="210" y1="90" x2="390" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0eb3c9" />
            <stop offset="55%" stopColor="#19dc8e" />
            <stop offset="100%" stopColor="#42f276" />
          </linearGradient>
        </defs>

        {/* Secondary wave edge */}
        {greenAccent ? (
          <>
            <path d="M0 0H390V86C355 112 310 120 250 112C175 102 90 100 0 126Z" fill={`url(#${greenWave})`} />
            <path d="M0 0H390V72C345 104 295 112 225 100C140 86 70 86 0 120Z" fill={`url(#${blueWave})`} />
            <path d="M0 0H390V64C335 94 275 104 205 94C125 82 65 82 0 112Z" fill={`url(#${navyGrad})`} />
          </>
        ) : (
          <>
            <path d="M0 0H390V92C330 118 255 118 180 106C105 94 50 96 0 116Z" fill={`url(#${blueWave})`} />
            <path d="M0 0H390V76C325 108 245 112 165 98C95 86 45 88 0 108Z" fill={`url(#${navyGrad})`} />
          </>
        )}
      </svg>

      <div className="mobile-header-inner">
        {showBack ? (
          <button type="button" className="mobile-back-btn" onClick={onBack} aria-label="Go back">
            <ChevronLeftIcon />
          </button>
        ) : (
          <span className="mobile-back-spacer" aria-hidden="true" />
        )}

        <div className="mobile-header-brand">
          <StrizhLogoMark className="mobile-header-logo" />
          <div className="mobile-header-wordmark">
            <span className="mhw-top">STRIZH</span>
            <span className="mhw-bottom">Orders</span>
          </div>
        </div>

        <span className="mobile-back-spacer" aria-hidden="true" />
      </div>
    </header>
  )
}

/**
 * Layered animated green -> cyan -> deep-blue bottom wave banner shared across all white mobile screens (Images 3 Right & 4).
 */
export function BottomWaveBanner({ className = '' }: { className?: string }) {
  const uid = useId()
  const g1 = `bw-g1-${uid}`
  const g2 = `bw-g2-${uid}`
  const g3 = `bw-g3-${uid}`

  return (
    <svg className={className} viewBox="0 0 390 88" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={g1} x1="0" y1="8" x2="360" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#46f377" />
          <stop offset="42%" stopColor="#14d99b" />
          <stop offset="80%" stopColor="#0c8be0" />
          <stop offset="100%" stopColor="#0754b2" />
        </linearGradient>
        <linearGradient id={g2} x1="0" y1="26" x2="390" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#12bda9" />
          <stop offset="50%" stopColor="#0b7fd5" />
          <stop offset="100%" stopColor="#06459b" />
        </linearGradient>
        <linearGradient id={g3} x1="0" y1="42" x2="390" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#074fa8" />
          <stop offset="55%" stopColor="#053a86" />
          <stop offset="100%" stopColor="#042966" />
        </linearGradient>
      </defs>
      <path
        className="wave-layer wave-front"
        d="M0 14 C 78 6, 152 44, 245 48 C 310 50, 355 24, 390 16 L 390 88 L 0 88 Z"
        fill={`url(#${g1})`}
      />
      <path
        className="wave-layer wave-mid"
        d="M0 36 C 85 26, 165 62, 260 54 C 322 48, 362 28, 390 24 L 390 88 L 0 88 Z"
        fill={`url(#${g2})`}
      />
      <path
        className="wave-layer wave-back"
        d="M0 64 C 90 36, 178 72, 275 58 C 330 50, 368 38, 390 36 L 390 88 L 0 88 Z"
        fill={`url(#${g3})`}
      />
    </svg>
  )
}
