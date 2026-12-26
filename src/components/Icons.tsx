import { useId } from 'react'

export function LikyCoderLogoMark({ className = '' }: { className?: string }) {
  const uid = useId()
  return (
    <svg className={className} viewBox="0 0 64 56" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`lc-primary-${uid}`} x1="6" y1="6" x2="46" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1486ff" />
          <stop offset="55%" stopColor="#0866f5" />
          <stop offset="100%" stopColor="#004ad6" />
        </linearGradient>
        <linearGradient id={`lc-cyan-${uid}`} x1="22" y1="16" x2="58" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3de0ff" />
          <stop offset="55%" stopColor="#14b4ff" />
          <stop offset="100%" stopColor="#0a7eff" />
        </linearGradient>
      </defs>
      {/* Left slanted L ribbon */}
      <path
        d="M27.8 5.5h-6.6c-2.6 0-5 1.5-6.1 3.9L5.9 28.8c-1.4 2.9-.8 6.4 1.3 8.8l5.1 5.9c1.3 1.5 3.2 2.4 5.2 2.4h26.4c2.4 0 4.6-1.4 5.7-3.6l3.2-6.4H24.6c-2.6 0-4.3-2.7-3.2-5l9.4-19.6c1.1-2.3-.5-5.8-3-5.8Z"
        fill={`url(#lc-primary-${uid})`}
      />
      {/* Top-right C fold ribbon */}
      <path
        d="M36.5 18.2c-2.3 0-4.4 1.3-5.4 3.4l-3.7 7.6h19.6c2.2 0 4.2-1.2 5.2-3.2l2.7-5.4c1.2-2.4-.5-5.2-3.2-5.2H36.5v2.8Z"
        fill={`url(#lc-cyan-${uid})`}
      />
      {/* Bottom-right C accent wing */}
      <path
        d="M34.2 35.9h16.6c2.6 0 4.3 2.7 3.1 5l-1.9 3.8c-1.2 2.3-3.5 3.8-6.1 3.8H29.4l4.8-12.6Z"
        fill={`url(#lc-cyan-${uid})`}
      />
    </svg>
  )
}

export function TelegramOrbSvg({ className = '' }: { className?: string }) {
  const uid = useId()
  return (
    <svg className={className} viewBox="0 0 84 84" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`tg-bg-${uid}`} x1="12" y1="8" x2="72" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#35c2ff" />
          <stop offset="52%" stopColor="#1491f4" />
          <stop offset="100%" stopColor="#0a66d8" />
        </linearGradient>
        <radialGradient id={`tg-hi-${uid}`} cx="30%" cy="22%" r="60%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="42" cy="42" r="38" fill={`url(#tg-bg-${uid})`} />
      <circle cx="42" cy="42" r="38" fill={`url(#tg-hi-${uid})`} />
      <circle cx="42" cy="42" r="37" stroke="rgba(255,255,255,0.45)" strokeWidth="2" />
      <path
        d="M58.4 25.8 20.6 40.3c-1.6.6-1.6 2.8.1 3.3l9.4 3 3.7 11.4c.5 1.5 2.4 1.9 3.5.7l5.4-5.7 10.6 7.8c1.3 1 3.2.2 3.6-1.4l5.4-30.5c.3-1.8-1.5-3.3-3.9-3.1Z"
        fill="#ffffff"
      />
      <path d="M30.1 46.6 52.8 32.1 36.2 49.4l-1.5 8.5-4.6-11.3Z" fill="#c7e8ff" />
    </svg>
  )
}

export function WhatsAppOrbSvg({ className = '' }: { className?: string }) {
  const uid = useId()
  return (
    <svg className={className} viewBox="0 0 84 84" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`wa-bg-${uid}`} x1="12" y1="8" x2="72" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#55ee87" />
          <stop offset="52%" stopColor="#21d163" />
          <stop offset="100%" stopColor="#0da849" />
        </linearGradient>
        <radialGradient id={`wa-hi-${uid}`} cx="30%" cy="22%" r="60%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.44" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="42" cy="42" r="38" fill={`url(#wa-bg-${uid})`} />
      <circle cx="42" cy="42" r="38" fill={`url(#wa-hi-${uid})`} />
      <circle cx="42" cy="42" r="37" stroke="rgba(255,255,255,0.45)" strokeWidth="2" />
      <path
        d="M42.2 21.5c-11.1 0-20.1 9-20.1 20.1 0 3.7 1 7.3 2.9 10.4L22 62.5l10.8-2.8c3 1.6 6.4 2.5 9.4 2.5 11.1 0 20.1-9 20.1-20.1s-9-20.6-20.1-20.6Z"
        stroke="#ffffff"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <path
        d="M50.8 46.8c-.5-.25-2.8-1.4-3.3-1.55-.45-.16-.76-.24-1.1.24-.32.48-1.25 1.56-1.53 1.88-.28.32-.56.36-1.05.12-.48-.24-2.05-.76-3.9-2.4-1.44-1.29-2.42-2.88-2.7-3.36-.28-.48-.03-.74.21-.98.22-.22.48-.56.73-.84.24-.28.32-.48.48-.8.16-.33.08-.61-.04-.85-.12-.24-1.1-2.64-1.5-3.61-.4-.95-.8-.82-1.1-.83h-.93c-.32 0-.84.12-1.29.6-.44.49-1.7 1.66-1.7 4.05s1.74 4.7 1.98 5.02c.24.33 3.43 5.23 8.31 7.33 1.16.5 2.06.8 2.77 1.02 1.16.37 2.22.32 3.06.19.93-.14 2.85-1.17 3.26-2.3.4-1.13.4-2.1.28-2.3-.12-.2-.44-.32-.93-.56Z"
        fill="#ffffff"
      />
    </svg>
  )
}

/**
 * Hero 3D Laptop + Telegram & WhatsApp Orbs + Glowing Cyan Orbital Rings
 * Matches Desktop (Image 2) and Mobile Login (Image 1 Left)
 */
export function LaptopHubIllustration({ className = '' }: { className?: string }) {
  const uid = useId()
  return (
    <div className={`hub-illus hub-illus--laptop ${className}`} aria-hidden="true">
      <svg className="hub-illus-svg" viewBox="0 0 480 250" fill="none">
        <defs>
          <linearGradient id={`orb-ring-${uid}`} x1="32" y1="150" x2="448" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#35d8ff" stopOpacity="0.25" />
            <stop offset="30%" stopColor="#1bc4ff" stopOpacity="0.9" />
            <stop offset="70%" stopColor="#2de4ff" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#1299ff" stopOpacity="0.25" />
          </linearGradient>
          <linearGradient id={`lap-screen-${uid}`} x1="155" y1="44" x2="310" y2="178" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0f2347" />
            <stop offset="55%" stopColor="#091632" />
            <stop offset="100%" stopColor="#0d2652" />
          </linearGradient>
          <linearGradient id={`lap-base-${uid}`} x1="150" y1="176" x2="368" y2="215" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#eef4fc" />
            <stop offset="55%" stopColor="#d4e2f4" />
            <stop offset="100%" stopColor="#a7bedb" />
          </linearGradient>
          <linearGradient id={`lap-lc-a-${uid}`} x1="210" y1="84" x2="262" y2="136" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#26a9ff" />
            <stop offset="100%" stopColor="#0b66f4" />
          </linearGradient>
          <linearGradient id={`lap-lc-b-${uid}`} x1="230" y1="96" x2="274" y2="134" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#56ecff" />
            <stop offset="100%" stopColor="#1ca8ff" />
          </linearGradient>
          <filter id={`soft-glow-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id={`drop-sh-${uid}`} x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#10499c" floodOpacity="0.2" />
          </filter>
        </defs>

        {/* Ground ambient shadow */}
        <ellipse cx="242" cy="216" rx="148" ry="20" fill="#8cb6ea" opacity="0.24" />

        {/* Back cyan orbital rings */}
        <ellipse
          cx="240"
          cy="144"
          rx="186"
          ry="48"
          stroke={`url(#orb-ring-${uid})`}
          strokeWidth="3.2"
          filter={`url(#soft-glow-${uid})`}
          className="hub-orbit-pulse"
        />
        <ellipse
          cx="240"
          cy="152"
          rx="158"
          ry="34"
          stroke="#49dbff"
          strokeOpacity="0.45"
          strokeWidth="1.8"
        />

        {/* Floating ambient cyan particles */}
        <circle cx="96" cy="186" r="5" fill="#179cff" opacity="0.7" />
        <circle cx="130" cy="60" r="3.5" fill="#32d2ff" opacity="0.75" />
        <circle cx="386" cy="176" r="5.5" fill="#1cb4ff" opacity="0.7" />
        <circle cx="352" cy="54" r="3.5" fill="#31e39c" opacity="0.75" />

        {/* Sleek 3D Laptop */}
        <g filter={`url(#drop-sh-${uid})`}>
          {/* Screen lid outer bezel */}
          <path
            d="M150 56c0-6.6 5.4-12 12-12h150c6.6 0 12 5.4 12 12v110H150V56Z"
            fill="#1f3154"
            stroke="#c9dcf5"
            strokeWidth="2.4"
          />
          {/* Screen glass */}
          <rect x="158" y="52" width="158" height="106" rx="6" fill={`url(#lap-screen-${uid})`} />
          {/* Screen subtle diagonal sheen */}
          <path d="M164 52h64l-42 106h-28V58c0-3.3 2.7-6 6-6Z" fill="#ffffff" opacity="0.06" />
          {/* Webcam dot */}
          <circle cx="237" cy="48" r="1.8" fill="#6f8bb8" />

          {/* Glowing LC monogram on laptop screen */}
          <g transform="translate(206 76) scale(0.95)">
            <path
              d="M27.8 5.5h-6.6c-2.6 0-5 1.5-6.1 3.9L5.9 28.8c-1.4 2.9-.8 6.4 1.3 8.8l5.1 5.9c1.3 1.5 3.2 2.4 5.2 2.4h26.4c2.4 0 4.6-1.4 5.7-3.6l3.2-6.4H24.6c-2.6 0-4.3-2.7-3.2-5l9.4-19.6c1.1-2.3-.5-5.8-3-5.8Z"
              fill={`url(#lap-lc-a-${uid})`}
            />
            <path
              d="M36.5 18.2c-2.3 0-4.4 1.3-5.4 3.4l-3.7 7.6h19.6c2.2 0 4.2-1.2 5.2-3.2l2.7-5.4c1.2-2.4-.5-5.2-3.2-5.2H36.5v2.8Z"
              fill={`url(#lap-lc-b-${uid})`}
            />
            <path
              d="M34.2 35.9h16.6c2.6 0 4.3 2.7 3.1 5l-1.9 3.8c-1.2 2.3-3.5 3.8-6.1 3.8H29.4l4.8-12.6Z"
              fill={`url(#lap-lc-b-${uid})`}
            />
          </g>

          {/* Laptop keyboard deck */}
          <path
            d="M148 166h178l34 28c3 2.5 1.2 7.4-2.7 7.4H136.7c-3.9 0-5.7-4.9-2.7-7.4l14-28Z"
            fill={`url(#lap-base-${uid})`}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          {/* Subtle keyboard grid lines */}
          <path d="M168 175h144M164 182h154M160 189h164" stroke="#7d9ac2" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="12 6" />
          {/* Trackpad */}
          <rect x="218" y="193" width="44" height="5" rx="2.5" fill="#9cb5d8" opacity="0.65" />
          {/* Front aluminum lip */}
          <path d="M134 201h226c0 4.2-3.6 7-8 7H142c-4.4 0-8-2.8-8-7Z" fill="#91add2" />
        </g>

        {/* Front orbital arc crossing below laptop */}
        <path
          d="M78 166 C 148 206, 326 208, 404 162"
          stroke="#2dd6ff"
          strokeWidth="3.2"
          strokeLinecap="round"
          filter={`url(#soft-glow-${uid})`}
        />
      </svg>

      <div className="hub-orb hub-orb--telegram">
        <TelegramOrbSvg />
      </div>
      <div className="hub-orb hub-orb--whatsapp">
        <WhatsAppOrbSvg />
      </div>
    </div>
  )
}

/**
 * Mobile Sign Up Illustration (Image 1 Center):
 * 3D Glossy Royal-Blue Security Shield + White Padlock + Telegram & WhatsApp Orbs + Orbital Rings
 */
export function SecurityShieldIllustration({ className = '' }: { className?: string }) {
  const uid = useId()
  return (
    <div className={`hub-illus hub-illus--shield ${className}`} aria-hidden="true">
      <svg className="hub-illus-svg" viewBox="0 0 360 180" fill="none">
        <defs>
          <linearGradient id={`sh-outer-${uid}`} x1="132" y1="20" x2="228" y2="150" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#46ccff" />
            <stop offset="45%" stopColor="#0f7aff" />
            <stop offset="100%" stopColor="#0842b8" />
          </linearGradient>
          <linearGradient id={`sh-inner-${uid}`} x1="142" y1="30" x2="220" y2="142" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1c8eff" />
            <stop offset="100%" stopColor="#0847c4" />
          </linearGradient>
          <filter id={`sh-drop-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#0b55cc" floodOpacity="0.28" />
          </filter>
        </defs>
        <ellipse cx="180" cy="116" rx="142" ry="34" stroke="#36ccff" strokeOpacity="0.7" strokeWidth="2.6" />
        <ellipse cx="180" cy="122" rx="116" ry="24" stroke="#62dfff" strokeOpacity="0.45" strokeWidth="1.8" />
        <g filter={`url(#sh-drop-${uid})`}>
          <path
            d="M180 18 232 38v42c0 35-22.2 65.5-52 76-29.8-10.5-52-41-52-76V38l52-20Z"
            fill={`url(#sh-outer-${uid})`}
            stroke="#c5e8ff"
            strokeWidth="2.5"
          />
          <path
            d="M180 27 224 44v35c0 29.8-18.8 55.6-44 65-25.2-9.4-44-35.2-44-65V44l44-17Z"
            fill={`url(#sh-inner-${uid})`}
          />
          {/* Padlock shackle */}
          <path
            d="M166 78v-11c0-7.7 6.3-14 14-14s14 6.3 14 14v11"
            stroke="#ffffff"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          {/* Padlock body */}
          <rect x="158" y="77" width="44" height="36" rx="9" fill="#ffffff" />
          <circle cx="180" cy="92" r="4.5" fill="#0b5ed7" />
          <path d="M180 95v9" stroke="#0b5ed7" strokeWidth="4" strokeLinecap="round" />
        </g>
      </svg>
      <div className="hub-orb hub-orb--telegram-sm">
        <TelegramOrbSvg />
      </div>
      <div className="hub-orb hub-orb--whatsapp-sm">
        <WhatsAppOrbSvg />
      </div>
    </div>
  )
}

/**
 * Mobile & Card Reset Password Illustration (Image 1 Right):
 * 3D Glossy Blue Envelope + Overlapping Refresh/Reset Badge + Glowing Orbital Arc
 */
export function ResetEnvelopeIllustration({ className = '' }: { className?: string }) {
  const uid = useId()
  return (
    <div className={`hub-illus hub-illus--envelope ${className}`} aria-hidden="true">
      <svg className="hub-illus-svg" viewBox="0 0 360 180" fill="none">
        <defs>
          <linearGradient id={`env-body-${uid}`} x1="104" y1="34" x2="236" y2="146" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#269dff" />
            <stop offset="100%" stopColor="#075be2" />
          </linearGradient>
          <linearGradient id={`env-badge-${uid}`} x1="202" y1="78" x2="266" y2="144" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#29b3ff" />
            <stop offset="100%" stopColor="#0967f0" />
          </linearGradient>
          <filter id={`env-drop-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#0b58d0" floodOpacity="0.24" />
          </filter>
        </defs>

        <ellipse cx="180" cy="116" rx="134" ry="30" stroke="#3acdff" strokeOpacity="0.65" strokeWidth="2.6" />
        <circle cx="62" cy="54" r="5" fill="#189cff" />
        <circle cx="88" cy="138" r="4" fill="#2ccbff" />
        <circle cx="294" cy="64" r="4.5" fill="#2ecaff" />

        <g filter={`url(#env-drop-${uid})`} transform="rotate(-7 175 90)">
          <rect x="106" y="42" width="136" height="94" rx="16" fill={`url(#env-body-${uid})`} stroke="#98d5ff" strokeWidth="2" />
          <path
            d="M114 50 174 96 234 50"
            stroke="#ffffff"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M114 128 152 96M234 128 196 96"
            stroke="#ffffff"
            strokeOpacity="0.32"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>

        {/* Overlapping circular refresh/reset badge */}
        <g filter={`url(#env-drop-${uid})`}>
          <circle cx="234" cy="114" r="34" fill="#ffffff" />
          <circle cx="234" cy="114" r="29" fill={`url(#env-badge-${uid})`} />
          <path
            d="M248 110a15 15 0 0 0-26.2-5.4M220 118a15 15 0 0 0 26.2 5.4"
            stroke="#ffffff"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path d="M249 101v10h-10" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M219 127v-10h10" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  )
}

/* ==================== FEATURE BADGE ICONS (Image 2 Hero Row) ==================== */

export function FeatureTelegramIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#1794f2" />
      <path d="M17.2 7.4 6.4 11.6c-.5.2-.5.9 0 1l2.7.9 1.1 3.3c.1.4.7.5 1 .2l1.6-1.6 3.1 2.3c.4.3.9.1 1-.4l1.5-8.9c.1-.6-.4-1.1-1.2-1Z" fill="#fff" />
    </svg>
  )
}

export function FeatureWhatsAppIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#1fd062" />
      <path
        d="M12.1 6.2a5.8 5.8 0 0 0-5 8.7l-.8 2.9 3-.8a5.8 5.8 0 1 0 2.8-10.8Z"
        stroke="#fff"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M14.4 13.4c-.15-.08-.85-.42-.99-.47-.13-.05-.23-.07-.33.08-.1.14-.38.47-.46.57-.09.1-.17.11-.32.04-.15-.08-.62-.23-1.18-.73-.44-.39-.73-.87-.82-1.02-.08-.14-.01-.22.06-.3.07-.06.15-.17.22-.25.07-.08.1-.15.15-.24.05-.1.02-.18-.01-.26-.04-.07-.33-.8-.45-1.09-.12-.29-.24-.25-.33-.25h-.28c-.1 0-.25.04-.39.18-.13.15-.51.5-.51 1.22s.53 1.42.6 1.52c.07.1 1.04 1.58 2.51 2.22.35.15.62.24.84.31.35.11.67.1.92.06.28-.04.86-.35.99-.7.12-.34.12-.63.08-.7-.03-.06-.13-.1-.28-.17Z"
        fill="#fff"
      />
    </svg>
  )
}

export function FeatureAiBotIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v3" stroke="#1878f3" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="2.6" r="1.4" fill="#1878f3" />
      <rect x="4.5" y="6.5" width="15" height="12" rx="4.5" fill="#1878f3" />
      <circle cx="9.4" cy="12" r="1.6" fill="#ffffff" />
      <circle cx="14.6" cy="12" r="1.6" fill="#ffffff" />
      <path d="M9.5 15.5c.8.6 1.6.9 2.5.9s1.7-.3 2.5-.9" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M2.5 11v3M21.5 11v3" stroke="#1878f3" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function FeatureBoltIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M13.2 2.8 5.8 13.2h5.4l-1.1 8 8.1-10.8h-5.4l.4-7.6Z" fill="#f5a623" stroke="#e8940e" strokeWidth="0.6" strokeLinejoin="round" />
    </svg>
  )
}

export function FeatureShieldIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2.6 19.5 5.6v5.6c0 4.9-3.2 9.1-7.5 10.6-4.3-1.5-7.5-5.7-7.5-10.6V5.6L12 2.6Z" fill="#15b96a" />
      <path d="M8.8 12.2 11 14.4 15.5 9.6" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/* ==================== UI & NAVIGATION ICONS ==================== */

export function HomeNavIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 3.2 3.2 10.5a1 1 0 0 0 .64 1.77H5.5v7.23a1.5 1.5 0 0 0 1.5 1.5h3.5v-5.5h3V21H17a1.5 1.5 0 0 0 1.5-1.5v-7.23h1.66a1 1 0 0 0 .64-1.77L12 3.2Z" />
    </svg>
  )
}

export function StarNavIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="m12 2.6 2.84 5.76 6.36.92-4.6 4.48 1.09 6.34L12 17.1l-5.69 3 1.09-6.34-4.6-4.48 6.36-.92L12 2.6Z" />
    </svg>
  )
}

export function InfoNavIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19Zm0 4.3a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Zm1.4 10.7h-2.8v-1.7h.7v-3.7h-.7v-1.7h2.1v5.4h.7v1.7Z" />
    </svg>
  )
}

export function SupportNavIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 13v-1a8 8 0 0 1 16 0v1" />
      <rect x="2.5" y="12.5" width="4" height="6" rx="1.8" />
      <rect x="17.5" y="12.5" width="4" height="6" rx="1.8" />
      <path d="M19.5 18.5a3.5 3.5 0 0 1-3.5 3h-2.5" />
    </svg>
  )
}

export function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  )
}

export function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.35 15.65A8.5 8.5 0 0 1 8.35 3.65a.75.75 0 0 0-.96-.96A9.75 9.75 0 1 0 21.31 16.6a.75.75 0 0 0-.96-.95Z" />
    </svg>
  )
}

export function ShieldCheckSmallIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2.8 19.2 5.6v5.4c0 4.7-3 8.8-7.2 10.2C7.8 19.8 4.8 15.7 4.8 11V5.6L12 2.8Z" stroke="currentColor" strokeWidth="2" />
      <path d="M8.8 12.1 11 14.3 15.4 9.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function MailIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.6" />
      <path d="m4.5 7.2 7.5 5.6 7.5-5.6" />
    </svg>
  )
}

export function LockIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.6" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function UserIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20c0-3.6 3.4-6 7.5-6s7.5 2.4 7.5 6" />
    </svg>
  )
}

export function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.2 12s3.5-6.5 9.8-6.5S21.8 12 21.8 12s-3.5 6.5-9.8 6.5S2.2 12 2.2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

export function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a2.8 2.8 0 0 0 3.8 3.8" />
      <path d="M9.7 5.7A10.6 10.6 0 0 1 12 5.5c6.3 0 9.8 6.5 9.8 6.5a18.2 18.2 0 0 1-4.1 4.8" />
      <path d="M6.4 6.8A18.2 18.2 0 0 0 2.2 12s3.5 6.5 9.8 6.5a10 10 0 0 0 3.7-.7" />
    </svg>
  )
}

export function SignInArrowIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 17l5-5-5-5" />
      <path d="M15 12H3" />
      <path d="M14 4h4.5A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14" />
    </svg>
  )
}

export function UserPlusIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9.5" cy="8" r="3.6" />
      <path d="M3 19.5c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5" />
      <path d="M19 8v6M16 11h6" />
    </svg>
  )
}

export function SendPlaneIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21.4 3.4a1 1 0 0 0-1.05-.21L3.3 9.76a1 1 0 0 0 .06 1.88l6.3 2.18 2.18 6.3a1 1 0 0 0 1.88.06l6.57-17.05a1 1 0 0 0-.89-1.73Z" />
    </svg>
  )
}

export function ArrowLeftIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </svg>
  )
}

export function ArrowRightIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  )
}

export function HashIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16" />
    </svg>
  )
}

export function InfoCircleBlueIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#0b75ff" />
      <circle cx="12" cy="8.2" r="1.3" fill="#ffffff" />
      <path d="M12 11.4v5.2" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

export function CheckCircleEmeraldIcon({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="56" height="56" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#dcfce7" />
      <circle cx="32" cy="32" r="22" fill="#16b96c" />
      <path d="m22.5 32.8 6.4 6.4 13-13.6" stroke="#ffffff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function GoogleLogo({ className = '' }: { className?: string }) {
  return (
    <svg className={className} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.88-3.02c-1.08.72-2.46 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.27 14.26A7.22 7.22 0 0 1 4.9 12c0-.79.14-1.55.37-2.26V6.63H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.37l4-3.11Z" />
      <path fill="#EA4335" d="M12 4.78c1.76 0 3.35.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.27 6.63l4 3.11C6.22 6.89 8.87 4.78 12 4.78Z" />
    </svg>
  )
}
