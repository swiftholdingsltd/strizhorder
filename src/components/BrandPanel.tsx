import { useId, useRef, type TouchEvent } from 'react'
import { CheckBadgeIcon, GrowthBadgeIcon, StrizhLogoMark, WalletBadgeIcon } from './Icons'

type BrandPanelProps = {
  mobileLanding?: boolean
  onContinue?: () => void
}

export function BrandPanel({ mobileLanding = false, onContinue }: BrandPanelProps) {
  const uid = useId()
  const touchStartY = useRef<number | null>(null)

  const handleTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (!mobileLanding) return
    touchStartY.current = event.touches[0]?.clientY ?? null
  }

  const handleTouchEnd = (event: TouchEvent<HTMLElement>) => {
    if (!mobileLanding || !onContinue || touchStartY.current === null) return
    const endY = event.changedTouches[0]?.clientY ?? touchStartY.current
    if (touchStartY.current - endY > 24) {
      onContinue()
    }
    touchStartY.current = null
  }

  return (
    <section
      className={`brand-panel ${mobileLanding ? 'brand-panel--mobile-landing' : 'brand-panel--desktop'}`}
      aria-label="About Strizh Orders"
      onClick={mobileLanding ? onContinue : undefined}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Subtle geometric diagonal background beams */}
      <div className="brand-bg-beams" aria-hidden="true">
        <span className="beam beam-1" />
        <span className="beam beam-2" />
        <span className="beam beam-3" />
      </div>

      {/* Main brand copy stack */}
      <div className="brand-content">
        <header className="brand-header anim-fade-up" style={{ animationDelay: '0.04s' }}>
          <div className="brand-lockup">
            <StrizhLogoMark className="brand-logo-svg" />
            <div className="brand-wordmark">
              <span className="brand-word-top">STRIZH</span>
              <span className="brand-word-bottom">Queue</span>
            </div>
          </div>

          <div className="brand-tagline-row">
            <span className="tagline-wing tagline-wing-left" aria-hidden="true" />
            <p className="brand-tagline">Queue. Serve. Grow.</p>
            <span className="tagline-wing tagline-wing-right" aria-hidden="true" />
          </div>
        </header>

        <div className="brand-divider anim-fade-up" style={{ animationDelay: '0.1s' }} aria-hidden="true" />

        <h1 className="brand-headline anim-fade-up" style={{ animationDelay: '0.16s' }}>
          Simple queue
          <br />
          management for
          <br />
          <span className="brand-headline-accent">
            Salons, Clinics,
            <br />
            Offices &amp; Service Teams.
          </span>
        </h1>

        <ul className="brand-benefits">
          <li className="anim-fade-up" style={{ animationDelay: '0.24s' }}>
            <span className="benefit-badge badge-green">
              <CheckBadgeIcon />
            </span>
            <span>Register customers &amp; QR check-in</span>
          </li>
          <li className="anim-fade-up" style={{ animationDelay: '0.31s' }}>
            <span className="benefit-badge badge-blue">
              <WalletBadgeIcon />
            </span>
            <span>Call next customer in one click</span>
          </li>
          <li className="anim-fade-up" style={{ animationDelay: '0.38s' }}>
            <span className="benefit-badge badge-yellow">
              <GrowthBadgeIcon />
            </span>
            <span>Live Radar Board &amp; offline mode</span>
          </li>
        </ul>
      </div>

      {/*
        3D Seller Illustration (exact Image 1, Image 2 & Image 3 Left layout):
        Unified 540x340 coordinate stage so phone, back trails, front trails,
        and all 3 floating social badges ALWAYS stay in millimeter-perfect alignment
        across every desktop and mobile screen size!
      */}
      <div className="seller-stage" aria-hidden="true">
        {/* Layer 1 (BEHIND phone): Back neon green/cyan orbital swoosh arcs */}
        <svg className="orbit-svg orbit-svg-back" viewBox="0 0 540 340" fill="none">
          <defs>
            <linearGradient id={`ob-1-${uid}`} x1="40" y1="260" x2="515" y2="115" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#14df93" stopOpacity="0.18" />
              <stop offset="30%" stopColor="#32f598" stopOpacity="0.88" />
              <stop offset="72%" stopColor="#2df09c" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#17c8b8" stopOpacity="0.45" />
            </linearGradient>
            <linearGradient id={`ob-2-${uid}`} x1="160" y1="220" x2="510" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1be49a" stopOpacity="0.1" />
              <stop offset="50%" stopColor="#46fa9f" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#1ed89c" stopOpacity="0.7" />
            </linearGradient>
            <filter id={`ob-glow-${uid}`} x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* Outer back ellipse sweeping behind WhatsApp & upper-right of phone */}
          <path
            className="orbit-path orbit-path-1"
            d="M155 182 C 34 218, 22 268, 128 260 C 260 250, 502 182, 506 122 C 508 94, 466 88, 424 98"
            stroke={`url(#ob-1-${uid})`}
            strokeWidth="2.8"
            strokeLinecap="round"
            filter={`url(#ob-glow-${uid})`}
          />
          {/* Inner upper-left return arc feeding into the front wrap */}
          <path
            className="orbit-path orbit-path-2"
            d="M276 184 C 194 216, 152 256, 198 282"
            stroke={`url(#ob-2-${uid})`}
            strokeWidth="2.5"
            strokeLinecap="round"
            filter={`url(#ob-glow-${uid})`}
          />
        </svg>

        {/* Layer 2: Tilted 3D Smartphone with metallic right-edge extrusion */}
        <div className="phone-stage">
          <div className="phone-3d-wrap">
            {/* 3D Right Extruded Metallic Side Frame */}
            <div className="phone-side-rail">
              <span className="phone-side-btn phone-side-btn-1" />
              <span className="phone-side-btn phone-side-btn-2" />
            </div>

            {/* Front Face Bezel + Screen */}
            <div className="phone-face">
              <div className="phone-inner-bezel">
                <div className="phone-screen">
                  <div className="phone-notch">
                    <span className="phone-speaker-slot" />
                  </div>
                  <div className="phone-glare" />
                  <div className="phone-order-content">
                    <div className="cart-badge-wrap">
                      <svg className="cart-svg" viewBox="0 0 68 58" fill="none">
                        <path
                          d="M5 8h10l6.8 29h29l6.8-20.5H19"
                          stroke="#ffffff"
                          strokeWidth="4.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M21.5 25h33.5M26.5 16.5l2.5 20.5M38 16.5v20.5M49.5 16.5L47 37"
                          stroke="#ffffff"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                        />
                        <circle cx="26.5" cy="48" r="4.6" fill="#ffffff" />
                        <circle cx="46.5" cy="48" r="4.6" fill="#ffffff" />
                      </svg>
                      <span className="cart-check-pill">
                        <svg viewBox="0 0 22 22" fill="none">
                          <path
                            d="M5.2 11.4 9.2 15.3 16.8 7.2"
                            stroke="#ffffff"
                            strokeWidth="3.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </div>
                    <span className="phone-order-label">Ticket A048 Ready!</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Layer 3 (IN FRONT OF phone): Glowing bright green arc crossing across lower screen */}
        <svg className="orbit-svg orbit-svg-front" viewBox="0 0 540 340" fill="none">
          <defs>
            <linearGradient id={`of-1-${uid}`} x1="175" y1="286" x2="495" y2="162" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#46fa9a" stopOpacity="0.95" />
              <stop offset="48%" stopColor="#35f394" stopOpacity="0.98" />
              <stop offset="82%" stopColor="#26e49e" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#16d2a4" stopOpacity="0.1" />
            </linearGradient>
            <filter id={`of-glow-${uid}`} x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="3.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path
            className="orbit-path orbit-path-front"
            d="M196 280 C 232 300, 344 294, 424 252 C 476 224, 514 166, 506 122"
            stroke={`url(#of-1-${uid})`}
            strokeWidth="3.4"
            strokeLinecap="round"
            filter={`url(#of-glow-${uid})`}
          />
        </svg>

        {/* Layer 4: Floating 3D Social App Badges */}
        {/* WhatsApp — glossy 3D green speech bubble with white ring + handset */}
        <div className="floating-social social-whatsapp">
          <svg viewBox="0 0 76 76" fill="none">
            <defs>
              <linearGradient id={`wa-bg-${uid}`} x1="10" y1="6" x2="66" y2="68" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#4bf27f" />
                <stop offset="55%" stopColor="#1fd662" />
                <stop offset="100%" stopColor="#11ab4a" />
              </linearGradient>
            </defs>
            {/* 3D depth extrusion rim */}
            <path
              d="M40 9C23.6 9 10.4 22.2 10.4 38.6c0 5.4 1.5 10.4 4.1 14.8L10.2 68.5l15.5-4.1c4.2 2.3 9.1 3.6 14.3 3.6 16.4 0 29.6-13.2 29.6-29.4C69.6 22.2 56.4 9 40 9Z"
              fill="#0c7d36"
            />
            {/* Main glossy green speech bubble body */}
            <path
              d="M37 7C20.8 7 7.8 20 7.8 36.2c0 5.3 1.4 10.3 4 14.6L7.6 65.6l15.2-4c4.2 2.3 9 3.6 14.2 3.6 16.2 0 29.2-13 29.2-29C66.2 20 53.2 7 37 7Z"
              fill={`url(#wa-bg-${uid})`}
            />
            {/* Crisp inner white speech-bubble outline */}
            <path
              d="M37 15.2c-11.6 0-21 9.4-21 21 0 3.9 1.1 7.6 3 10.7l-2.6 9.5 9.8-2.6c3 1.7 6.8 2.8 10.8 2.8 11.6 0 21-9.4 21-20.8 0-11.4-9.4-20.6-21-20.6Z"
              stroke="#ffffff"
              strokeWidth="3.8"
              strokeLinejoin="round"
            />
            {/* Crisp white phone handset */}
            <path
              d="M46.4 41.2c-.52-.26-3.06-1.51-3.54-1.69-.48-.18-.82-.26-1.18.26-.35.52-1.34 1.69-1.64 2.04-.3.35-.6.4-1.12.13-.52-.26-2.2-.81-4.19-2.59-1.55-1.38-2.6-3.09-2.9-3.61-.3-.52-.03-.8.23-1.06.23-.23.52-.6.78-.91.26-.3.35-.52.52-.87.18-.35.09-.65-.04-.91-.13-.26-1.18-2.83-1.61-3.87-.42-1.01-.85-.88-1.18-.89h-1c-.35 0-.91.13-1.38.65-.48.52-1.83 1.78-1.83 4.35s1.87 5.05 2.13 5.39c.26.35 3.68 5.61 8.91 7.87 1.24.54 2.22.86 2.98 1.1 1.25.4 2.39.34 3.28.21 1-.15 3.06-1.26 3.5-2.47.43-1.21.43-2.26.3-2.47-.13-.22-.48-.35-1-.61Z"
              fill="#ffffff"
            />
          </svg>
        </div>

        {/* Instagram — vibrant sunset gradient glossy 3D rounded square */}
        <div className="floating-social social-instagram">
          <svg viewBox="0 0 68 68" fill="none">
            <defs>
              <radialGradient id={`ig-bg-${uid}`} cx="20%" cy="88%" r="108%">
                <stop offset="0%" stopColor="#ffdd55" />
                <stop offset="28%" stopColor="#ff6633" />
                <stop offset="56%" stopColor="#e12d6d" />
                <stop offset="82%" stopColor="#9c27b5" />
                <stop offset="100%" stopColor="#4f5bd5" />
              </radialGradient>
            </defs>
            <rect x="7" y="7" width="56" height="56" rx="16" fill="#4b1566" opacity="0.55" />
            <rect x="4" y="4" width="56" height="56" rx="16" fill={`url(#ig-bg-${uid})`} />
            <rect x="14.5" y="14.5" width="35" height="35" rx="10" stroke="#ffffff" strokeWidth="3.9" />
            <circle cx="32" cy="32" r="8.5" stroke="#ffffff" strokeWidth="3.9" />
            <circle cx="42.5" cy="21.5" r="2.6" fill="#ffffff" />
          </svg>
        </div>

        {/* TikTok — obsidian dark glossy rounded square with cyan/pink/white note */}
        <div className="floating-social social-tiktok">
          <svg viewBox="0 0 68 68" fill="none">
            <rect x="7" y="7" width="56" height="56" rx="15" fill="#02040b" />
            <rect x="4" y="4" width="56" height="56" rx="15" fill="#090d1b" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" />
            <g transform="translate(-1.9 -1.3)">
              <path d="M36 16.5v22a7.5 7.5 0 1 1-5.2-7.2v5.6a2.7 2.7 0 1 0 1.8 2.6V16.5H36Z" fill="#25F4EE" />
              <path d="M36 16.5c.8 4.4 4.1 7.7 8.7 8.3v4.6c-3.3-.1-6.2-1.3-8.7-3.3v-9.6Z" fill="#25F4EE" />
            </g>
            <g transform="translate(1.9 1.4)">
              <path d="M36 16.5v22a7.5 7.5 0 1 1-5.2-7.2v5.6a2.7 2.7 0 1 0 1.8 2.6V16.5H36Z" fill="#FE2C55" />
              <path d="M36 16.5c.8 4.4 4.1 7.7 8.7 8.3v4.6c-3.3-.1-6.2-1.3-8.7-3.3v-9.6Z" fill="#FE2C55" />
            </g>
            <path d="M36.3 17v21.8a7.3 7.3 0 1 1-5.1-7v5.5a2.7 2.7 0 1 0 1.8 2.6V17h3.3Z" fill="#ffffff" />
            <path d="M36.3 17c.8 4.3 4.1 7.6 8.6 8.1v4.5c-3.3-.1-6.2-1.3-8.6-3.2V17Z" fill="#ffffff" />
          </svg>
        </div>
      </div>

      {/* Layered bottom glowing waves (tucks cleanly over the bottom of the tilted phone) */}
      <svg className="brand-waves" viewBox="0 0 640 165" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`bw-lime-${uid}`} x1="0" y1="15" x2="620" y2="115" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#46f477" />
            <stop offset="32%" stopColor="#14d99e" />
            <stop offset="66%" stopColor="#0c8be0" />
            <stop offset="100%" stopColor="#06459b" />
          </linearGradient>
          <linearGradient id={`bw-teal-${uid}`} x1="0" y1="55" x2="640" y2="155" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0fa8c8" />
            <stop offset="48%" stopColor="#0969c7" />
            <stop offset="100%" stopColor="#053887" />
          </linearGradient>
          <linearGradient id={`bw-deep-${uid}`} x1="0" y1="88" x2="640" y2="165" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06489e" />
            <stop offset="55%" stopColor="#04337a" />
            <stop offset="100%" stopColor="#032258" />
          </linearGradient>
        </defs>
        <path
          className="wave-layer wave-front"
          d="M0 34 C 110 58, 195 112, 340 118 C 460 124, 558 92, 640 68 L 640 165 L 0 165 Z"
          fill={`url(#bw-lime-${uid})`}
        />
        <path
          className="wave-layer wave-mid"
          d="M0 68 C 122 86, 212 132, 368 128 C 482 125, 566 96, 640 82 L 640 165 L 0 165 Z"
          fill={`url(#bw-teal-${uid})`}
        />
        <path
          className="wave-layer wave-back"
          d="M0 112 C 138 96, 234 146, 392 140 C 504 136, 578 112, 640 104 L 640 165 L 0 165 Z"
          fill={`url(#bw-deep-${uid})`}
        />
      </svg>
    </section>
  )
}
