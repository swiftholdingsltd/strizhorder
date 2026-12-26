import { useId } from 'react'

/* ==================== SIDEBAR & TOPBAR ICONS ==================== */

export function DashHomeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 3.2 3.2 10.5a1 1 0 0 0 .64 1.77H5.5v7.23a1.5 1.5 0 0 0 1.5 1.5h3.5v-5.5h3V21H17a1.5 1.5 0 0 0 1.5-1.5v-7.23h1.66a1 1 0 0 0 .64-1.77L12 3.2Z" />
    </svg>
  )
}

export function DashLinkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l2.92-2.92a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-2.92 2.92a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  )
}

export function DashShuffleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 3h5v5" />
      <path d="M4 20 21 3" />
      <path d="M21 16v5h-5" />
      <path d="M15 15l6 6" />
      <path d="M4 4l5 5" />
    </svg>
  )
}

export function DashGroupsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="8" r="3.4" />
      <path d="M2.6 19.2c0-3.2 2.8-5.4 6.4-5.4s6.4 2.2 6.4 5.4v.8H2.6v-.8Z" />
      <circle cx="16.8" cy="9.2" r="2.6" opacity="0.88" />
      <path d="M16.6 13.8c2.6.2 4.8 1.9 4.8 4.8v.6h-4.6v-.8c0-1.9-.7-3.4-1.8-4.5.5-.1 1-.1 1.6-.1Z" opacity="0.88" />
    </svg>
  )
}

export function DashPlaneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21.2 3.6a1 1 0 0 0-1.08-.17L3.1 10.2a1 1 0 0 0 .08 1.88l5.6 1.94 2.1 6.1a1 1 0 0 0 1.82.12l8.65-15.4a1 1 0 0 0-.15-1.24Z" />
    </svg>
  )
}

export function DashBotIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M11 2h2v3h-2V2Z" />
      <rect x="4" y="6" width="16" height="12" rx="4" />
      <circle cx="9.2" cy="12" r="1.5" fill="#ffffff" />
      <circle cx="14.8" cy="12" r="1.5" fill="#ffffff" />
      <rect x="1.5" y="10" width="2" height="4" rx="1" />
      <rect x="20.5" y="10" width="2" height="4" rx="1" />
    </svg>
  )
}

export function DashInboxIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  )
}

export function DashHistoryIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

export function DashSettingsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.1 7.1 0 0 0-1.63-.94l-.36-2.54a.5.5 0 0 0-.49-.42h-3.84a.5.5 0 0 0-.49.42l-.36 2.54c-.58.24-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.4.3.6.22l2.39-.96c.5.39 1.05.71 1.63.94l.36 2.54c.05.24.25.42.49.42h3.84c.24 0 .44-.18.49-.42l.36-2.54c.58-.23 1.13-.55 1.63-.94l2.39.96c.22.09.47 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2Z" />
    </svg>
  )
}

export function DashCrownIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3 17.5h18l-1.4-9.8-4.7 4L12 5.2 9.1 11.7l-4.7-4L3 17.5Z" fill="#f5a623" />
      <rect x="4" y="19" width="16" height="2" rx="1" fill="#e59312" />
    </svg>
  )
}

export function DashSearchIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7.5" />
      <path d="m20.5 20.5-4.1-4.1" />
    </svg>
  )
}

export function DashCalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
      <path d="M8 2.5v4M16 2.5v4M3 9.5h18" />
    </svg>
  )
}

export function DashBellIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  )
}

export function DashChevronDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export function DashChatBlueIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H9.6L5 19.8V16h-.5A2.5 2.5 0 0 1 2 13.5v-6A2 2 0 0 1 4 5.5Z" fill="#1782ff" />
      <circle cx="8.5" cy="9.5" r="1.2" fill="#fff" />
      <circle cx="12" cy="9.5" r="1.2" fill="#fff" />
      <circle cx="15.5" cy="9.5" r="1.2" fill="#fff" />
    </svg>
  )
}

export function DashBoltCircleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#fef3c7" />
      <path d="M13.1 5 7.4 13h4.2l-.8 6 5.8-8h-4.2l.7-6Z" fill="#f5a623" />
    </svg>
  )
}

export function DashBarActivityIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="6" fill="#e6f1ff" />
      <rect x="6.5" y="13" width="2.4" height="5" rx="1" fill="#3a9bff" />
      <rect x="10.8" y="9.5" width="2.4" height="8.5" rx="1" fill="#1479ff" />
      <rect x="15.1" y="6.5" width="2.4" height="11.5" rx="1" fill="#075be6" />
    </svg>
  )
}

export function DashGrowthChartGraphic() {
  const uid = useId()
  return (
    <svg width="56" height="48" viewBox="0 0 58 50" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`gr-bar-${uid}`} x1="6" y1="44" x2="54" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1b82ff" />
          <stop offset="100%" stopColor="#17d4a5" />
        </linearGradient>
      </defs>
      <path d="M8 26 22 17 34 21 50 7" stroke={`url(#gr-bar-${uid})`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M43 7h7v7" stroke="#17d4a5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="7" y="34" width="7" height="12" rx="2.5" fill="#46a3ff" opacity="0.82" />
      <rect x="19" y="29" width="7" height="17" rx="2.5" fill="#2388ff" opacity="0.88" />
      <rect x="31" y="24" width="7" height="22" rx="2.5" fill="#1275f5" />
      <rect x="43" y="17" width="7" height="29" rx="2.5" fill={`url(#gr-bar-${uid})`} />
    </svg>
  )
}

export function DashHeroLaptopArt() {
  const uid = useId()
  return (
    <svg className="dash-hero-art" viewBox="0 0 250 185" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`dh-scr-${uid}`} x1="56" y1="44" x2="178" y2="146" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#122952" />
          <stop offset="100%" stopColor="#07142d" />
        </linearGradient>
        <linearGradient id={`dh-base-${uid}`} x1="54" y1="138" x2="218" y2="172" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e8f1fc" />
          <stop offset="100%" stopColor="#9eb8dc" />
        </linearGradient>
        <linearGradient id={`dh-tg-${uid}`} x1="36" y1="24" x2="90" y2="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#35c3ff" />
          <stop offset="100%" stopColor="#0c6ee8" />
        </linearGradient>
        <linearGradient id={`dh-wa-${uid}`} x1="132" y1="6" x2="188" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4ef083" />
          <stop offset="100%" stopColor="#0da849" />
        </linearGradient>
      </defs>

      {/* Soft platform glow */}
      <ellipse cx="128" cy="158" rx="94" ry="20" fill="#26a9ff" opacity="0.18" />
      <ellipse cx="128" cy="150" rx="86" ry="26" stroke="#22c8ff" strokeOpacity="0.55" strokeWidth="2.4" />

      {/* Leaf/botanical energy swooshes */}
      <path d="M56 144 C 24 126, 16 96, 18 76 C 36 92, 54 112, 68 138 Z" fill="#20c774" opacity="0.72" />
      <path d="M180 120 C 204 102, 214 82, 212 64 C 194 78, 184 96, 174 114 Z" fill="#28d483" opacity="0.65" />

      {/* Tilted Laptop */}
      <g transform="rotate(-6 120 112)">
        <rect x="64" y="54" width="112" height="80" rx="9" fill="#1e355c" stroke="#bfd9f8" strokeWidth="2" />
        <rect x="70" y="60" width="100" height="68" rx="5" fill={`url(#dh-scr-${uid})`} />
        {/* LC Logo inside laptop */}
        <g transform="translate(101 76) scale(0.62)">
          <path d="M27.8 5.5h-6.6c-2.6 0-5 1.5-6.1 3.9L5.9 28.8c-1.4 2.9-.8 6.4 1.3 8.8l5.1 5.9c1.3 1.5 3.2 2.4 5.2 2.4h26.4c2.4 0 4.6-1.4 5.7-3.6l3.2-6.4H24.6c-2.6 0-4.3-2.7-3.2-5l9.4-19.6c1.1-2.3-.5-5.8-3-5.8Z" fill="#1d92ff" />
          <path d="M36.5 18.2c-2.3 0-4.4 1.3-5.4 3.4l-3.7 7.6h19.6c2.2 0 4.2-1.2 5.2-3.2l2.7-5.4c1.2-2.4-.5-5.2-3.2-5.2H36.5v2.8Z" fill="#46e2ff" />
          <path d="M34.2 35.9h16.6c2.6 0 4.3 2.7 3.1 5l-1.9 3.8c-1.2 2.3-3.5 3.8-6.1 3.8H29.4l4.8-12.6Z" fill="#46e2ff" />
        </g>
        <path d="M62 134h116l24 22c2 1.8.8 5-1.8 5H74c-2.6 0-3.8-3.2-1.8-5l-10.2-22Z" fill={`url(#dh-base-${uid})`} />
        <path d="M84 143h84M80 149h92" stroke="#7d9cc4" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" strokeDasharray="8 5" />
      </g>

      {/* Floating Telegram Orb */}
      <g>
        <circle cx="66" cy="48" r="27" fill={`url(#dh-tg-${uid})`} stroke="rgba(255,255,255,0.5)" strokeWidth="2" />
        <path d="M77.4 37 51.6 46.8c-1 .4-1 1.8.1 2.2l6.2 2 2.4 7.6c.3 1 1.6 1.2 2.3.5l3.6-3.8 7 5.2c.9.7 2.1.1 2.4-1l3.6-20.3c.2-1.2-1-2.3-1.8-2.2Z" fill="#ffffff" />
      </g>

      {/* Floating WhatsApp Orb */}
      <g>
        <circle cx="164" cy="34" r="27" fill={`url(#dh-wa-${uid})`} stroke="rgba(255,255,255,0.5)" strokeWidth="2" />
        <path d="M164 19.5c-7.9 0-14.3 6.4-14.3 14.3 0 2.6.7 5.1 2 7.3L149.6 49l7.7-2c2.1 1.1 4.4 1.8 6.7 1.8 7.9 0 14.3-6.4 14.3-14.3S171.9 19.5 164 19.5Z" stroke="#ffffff" strokeWidth="2.8" strokeLinejoin="round" />
        <path d="M170.2 37.6c-.4-.2-2-1-2.3-1.1-.3-.1-.5-.2-.8.2-.2.3-.9 1.1-1.1 1.3-.2.2-.4.3-.7.1-.3-.2-1.4-.5-2.8-1.7-1-.9-1.7-2-1.9-2.4-.2-.3 0-.5.2-.7.1-.2.3-.4.5-.6.2-.2.2-.3.3-.6.1-.2.1-.4 0-.6-.1-.2-.8-1.9-1.1-2.5-.3-.7-.6-.6-.8-.6h-.7c-.2 0-.6.1-.9.4-.3.3-1.2 1.2-1.2 2.9s1.2 3.3 1.4 3.5c.2.2 2.4 3.7 5.9 5.2.8.3 1.5.6 2 .7.8.3 1.6.2 2.2.1.7-.1 2-.8 2.3-1.6.3-.8.3-1.5.2-1.6-.1-.1-.3-.2-.7-.4Z" fill="#ffffff" />
      </g>
    </svg>
  )
}

export function DashWhatsAppPhoneArt() {
  const uid = useId()
  return (
    <svg className="dash-wa-phone-svg" viewBox="0 0 156 218" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`wap-aura-${uid}`} cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor="#1de37c" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#1de37c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`wap-scr-${uid}`} x1="36" y1="22" x2="122" y2="194" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0da856" />
          <stop offset="52%" stopColor="#099649" />
          <stop offset="100%" stopColor="#057038" />
        </linearGradient>
      </defs>
      <circle cx="78" cy="112" r="76" fill={`url(#wap-aura-${uid})`} />
      <ellipse cx="78" cy="202" rx="52" ry="9" fill="#0a2e20" opacity="0.22" />

      <g transform="rotate(3 78 106)">
        {/* Outer titanium phone frame */}
        <rect x="28" y="14" width="100" height="184" rx="22" fill="#0d1829" stroke="#536889" strokeWidth="2.5" />
        {/* Green WhatsApp Screen */}
        <rect x="35" y="21" width="86" height="170" rx="16" fill={`url(#wap-scr-${uid})`} />
        {/* Dynamic island pill */}
        <rect x="64" y="27" width="28" height="6.5" rx="3.2" fill="#061614" />
        {/* Screen diagonal shine */}
        <path d="M35 37c0-8.8 7.2-16 16-16h34L44 180c-5.5-2.5-9-8-9-14.5V37Z" fill="#ffffff" opacity="0.09" />
        {/* Centered crisp WhatsApp Icon */}
        <circle cx="78" cy="108" r="30" fill="#25d366" stroke="#ffffff" strokeWidth="4" />
        <path
          d="M78 86c-11.8 0-21.4 9.6-21.4 21.4 0 3.9 1.1 7.6 3 10.9l-3.1 11.4 11.7-3.1c3.1 1.7 6.5 2.6 9.8 2.6 11.8 0 21.4-9.6 21.4-21.4S89.8 86 78 86Z"
          fill="#25d366"
          stroke="#ffffff"
          strokeWidth="3.6"
          strokeLinejoin="round"
        />
        <path
          d="M87.4 113.4c-.5-.3-3.1-1.5-3.6-1.7-.5-.2-.8-.3-1.2.3-.4.5-1.3 1.7-1.6 2-.3.4-.6.4-1.1.1-.5-.3-2.2-.8-4.2-2.6-1.6-1.4-2.6-3.1-2.9-3.6-.3-.5 0-.8.2-1.1.2-.2.5-.6.8-.9.3-.3.4-.5.5-.9.2-.4.1-.7 0-.9-.1-.3-1.2-2.8-1.6-3.9-.4-1-.9-.9-1.2-.9h-1c-.3 0-.9.1-1.4.7-.5.5-1.8 1.8-1.8 4.4s1.9 5.1 2.1 5.4c.3.4 3.7 5.6 8.9 7.9 1.2.5 2.2.9 3 1.1 1.3.4 2.4.3 3.3.2 1-.2 3.1-1.3 3.5-2.5.4-1.2.4-2.3.3-2.5-.1-.2-.5-.3-1-.6Z"
          fill="#ffffff"
        />
        {/* Bottom home indicator */}
        <rect x="64" y="182" width="28" height="3.5" rx="1.8" fill="rgba(255,255,255,0.65)" />
      </g>
    </svg>
  )
}

export function DashAiRobotArt() {
  const uid = useId()
  return (
    <svg className="dash-robot-svg" viewBox="0 0 118 128" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`rb-shell-${uid}`} x1="22" y1="20" x2="96" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#dceaff" />
          <stop offset="100%" stopColor="#b0cff7" />
        </linearGradient>
        <linearGradient id={`rb-visor-${uid}`} x1="34" y1="36" x2="84" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f2554" />
          <stop offset="100%" stopColor="#06122e" />
        </linearGradient>
      </defs>
      <ellipse cx="58" cy="118" rx="34" ry="7" fill="#0d6efd" opacity="0.22" />
      {/* Antenna */}
      <path d="M58 14v12" stroke="#1e8cff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="58" cy="11" r="5" fill="#2ccbff" stroke="#ffffff" strokeWidth="1.5" />
      {/* Ears */}
      <rect x="14" y="44" width="10" height="22" rx="5" fill="#177eff" />
      <rect x="92" y="44" width="10" height="22" rx="5" fill="#177eff" />
      {/* Head */}
      <rect x="22" y="24" width="72" height="52" rx="22" fill={`url(#rb-shell-${uid})`} stroke="#9ac1f2" strokeWidth="2" />
      {/* Visor */}
      <rect x="31" y="34" width="54" height="32" rx="13" fill={`url(#rb-visor-${uid})`} />
      {/* Glowing cyan eyes & smile */}
      <circle cx="46" cy="48" r="5.2" fill="#32e4ff" />
      <circle cx="70" cy="48" r="5.2" fill="#32e4ff" />
      <circle cx="47.5" cy="46.5" r="1.8" fill="#ffffff" />
      <circle cx="71.5" cy="46.5" r="1.8" fill="#ffffff" />
      <path d="M51 57c2.4 2.4 11.6 2.4 14 0" stroke="#32e4ff" strokeWidth="2.6" strokeLinecap="round" />
      {/* Body */}
      <rect x="32" y="79" width="52" height="34" rx="16" fill={`url(#rb-shell-${uid})`} stroke="#9ac1f2" strokeWidth="2" />
      <rect x="46" y="88" width="24" height="14" rx="7" fill="#147dff" opacity="0.88" />
      <circle cx="58" cy="95" r="3.2" fill="#46e8ff" />
      {/* Left arm */}
      <path d="M32 88c-9 2-12 10-8 16" stroke="#1c84ff" strokeWidth="7.5" strokeLinecap="round" />
      {/* Right arm thumbs up */}
      <path d="M84 88c8 1 13-3 15-9" stroke="#1c84ff" strokeWidth="7.5" strokeLinecap="round" />
      <circle cx="101" cy="76" r="5.5" fill="#e6f2ff" stroke="#1c84ff" strokeWidth="2" />
    </svg>
  )
}

export function DashHealthShieldArt() {
  const uid = useId()
  return (
    <svg className="dash-health-shield-svg" viewBox="0 0 64 70" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`hs-grad-${uid}`} x1="10" y1="6" x2="54" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#32e685" />
          <stop offset="100%" stopColor="#0eb35a" />
        </linearGradient>
      </defs>
      <path
        d="M32 4 56 13.5v19.5c0 16.5-10.3 30.8-24 35.5C18.3 63.8 8 49.5 8 33V13.5L32 4Z"
        fill={`url(#hs-grad-${uid})`}
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="2.4"
      />
      <path
        d="m21.5 34.5 7.2 7.2 14.5-15"
        stroke="#ffffff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function DashCheckGreenIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#18be66" />
      <path d="m7.8 12.2 2.9 2.9 5.8-6" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function DashCalendarActionIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="3.5" fill="#f7a822" />
      <path d="M3 9.5h18" stroke="#ffffff" strokeWidth="1.8" />
      <rect x="7" y="2.8" width="2.4" height="4.2" rx="1.2" fill="#e58c0e" />
      <rect x="14.6" y="2.8" width="2.4" height="4.2" rx="1.2" fill="#e58c0e" />
      <rect x="7" y="12.5" width="3" height="3" rx="0.8" fill="#ffffff" />
      <rect x="12" y="12.5" width="5" height="2.4" rx="1" fill="#ffffff" />
      <rect x="12" y="16.2" width="3.5" height="2.2" rx="1" fill="#ffffff" />
    </svg>
  )
}

export function DashInboxActionIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8.5a2.5 2.5 0 0 1-2.5 2.5H9.5L5 20.2V16.5h-.5A2.5 2.5 0 0 1 2 14V7.5A2 2 0 0 1 4 5.5Z" fill="#7c56f6" />
      <circle cx="8.5" cy="10" r="1.3" fill="#ffffff" />
      <circle cx="12" cy="10" r="1.3" fill="#ffffff" />
      <circle cx="15.5" cy="10" r="1.3" fill="#ffffff" />
    </svg>
  )
}

export function DashQrMiniIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.2" />
      <rect x="14" y="3" width="7" height="7" rx="1.2" />
      <rect x="3" y="14" width="7" height="7" rx="1.2" />
      <path d="M14 14h3v3h-3zM19 14h2v2M14 19h2v2M19 19h2v2" />
    </svg>
  )
}

export function DashBoltPlainIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M13.5 2.5 5.5 13.5h5.5l-1 8 8.5-11h-5.5l.5-8Z" fill="#f5a623" />
    </svg>
  )
}

export function DashStatsBarsIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="12" width="3.5" height="9" rx="1.2" fill="#2d95ff" />
      <rect x="10.2" y="7.5" width="3.5" height="13.5" rx="1.2" fill="#1077f5" />
      <rect x="17" y="3.5" width="3.5" height="17.5" rx="1.2" fill="#0856d4" />
    </svg>
  )
}

export function DashPurpleBotCircleIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v2.5" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="2.6" r="1.2" fill="#8b5cf6" />
      <rect x="4.5" y="6" width="15" height="12.5" rx="4.2" fill="#8b5cf6" />
      <circle cx="9.3" cy="12" r="1.5" fill="#ffffff" />
      <circle cx="14.7" cy="12" r="1.5" fill="#ffffff" />
      <path d="M9.6 15.3c.7.5 1.5.8 2.4.8s1.7-.3 2.4-.8" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M2.5 10.8v3M21.5 10.8v3" stroke="#8b5cf6" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function DashOrangeGroupsCircleIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8.2" r="3.1" fill="#f59e0b" />
      <path d="M6.4 18.6c0-2.9 2.5-4.9 5.6-4.9s5.6 2 5.6 4.9v.7H6.4v-.7Z" fill="#f59e0b" />
      <circle cx="6.2" cy="10" r="2.2" fill="#fb923c" />
      <path d="M2.4 18.4c0-2 1.6-3.5 3.6-3.7-.7.9-1.1 2.1-1.1 3.7v.6H2.4v-.6Z" fill="#fb923c" />
      <circle cx="17.8" cy="10" r="2.2" fill="#fb923c" />
      <path d="M21.6 18.4c0-2-1.6-3.5-3.6-3.7.7.9 1.1 2.1 1.1 3.7v.6h2.5v-.6Z" fill="#fb923c" />
    </svg>
  )
}
