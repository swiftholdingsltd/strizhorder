import { useId } from 'react'

export function ConnShieldBlueIcon() {
  const uid = useId()
  return (
    <svg width="34" height="34" viewBox="0 0 38 38" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`csb-${uid}`} x1="6" y1="4" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#269dff" />
          <stop offset="100%" stopColor="#085ee8" />
        </linearGradient>
      </defs>
      <circle cx="19" cy="19" r="18" fill="#dbeeff" />
      <path d="M19 7.5 28 11v7.2c0 6-3.8 11.2-9 13-5.2-1.8-9-7-9-13V11l9-3.5Z" fill={`url(#csb-${uid})`} />
      <path d="m15 19.2 2.7 2.7 5.5-5.7" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ConnShieldGreenHero() {
  const uid = useId()
  return (
    <svg className="conn-green-shield-art" viewBox="0 0 68 74" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`csg-${uid}`} x1="12" y1="6" x2="56" y2="66" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2fe682" />
          <stop offset="100%" stopColor="#0ca956" />
        </linearGradient>
      </defs>
      <path
        d="M34 5 59 14.5v20.5c0 17.5-11 32.5-25 37.5C20 67.5 9 52.5 9 35V14.5L34 5Z"
        fill={`url(#csg-${uid})`}
        stroke="#ffffff"
        strokeWidth="3"
      />
      <path d="m23 36.5 7.5 7.5 15-15.5" stroke="#ffffff" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ConnTelegramLaptopArt() {
  const uid = useId()
  return (
    <svg className="conn-tg-laptop-svg" viewBox="0 0 184 142" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`ctl-scr-${uid}`} x1="30" y1="22" x2="128" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#143266" />
          <stop offset="100%" stopColor="#081633" />
        </linearGradient>
        <linearGradient id={`ctl-base-${uid}`} x1="28" y1="96" x2="156" y2="122" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#e8f2fd" />
          <stop offset="100%" stopColor="#9db8dc" />
        </linearGradient>
      </defs>
      <ellipse cx="92" cy="122" rx="70" ry="14" fill="#1884ff" opacity="0.16" />
      <g transform="rotate(-5 86 72)">
        <rect x="28" y="24" width="106" height="72" rx="9" fill="#1d355e" stroke="#c3dcfa" strokeWidth="2" />
        <rect x="34" y="30" width="94" height="60" rx="5" fill={`url(#ctl-scr-${uid})`} />
        <circle cx="81" cy="60" r="19" fill="#1894f6" />
        <path d="M89.2 52.2 71.2 59.1c-.7.3-.7 1.3.1 1.6l4.4 1.4 1.7 5.3c.2.7 1.1.9 1.6.3l2.5-2.6 4.9 3.6c.6.5 1.5.1 1.7-.7l2.5-14.2c.2-.9-.7-1.7-1.4-1.6Z" fill="#ffffff" />
        <path d="M26 96h110l20 18c1.6 1.5.6 4.2-1.6 4.2H36c-2.2 0-3.2-2.7-1.6-4.2L26 96Z" fill={`url(#ctl-base-${uid})`} />
      </g>
      <circle cx="136" cy="96" r="19" fill="#0d7aff" stroke="#ffffff" strokeWidth="3.5" />
      <path d="M136 88v16M128 96h16" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  )
}

export function ConnWhatsAppMiniPhone({ verified = false }: { verified?: boolean }) {
  return (
    <div className="conn-mini-phone-wrap" aria-hidden="true">
      <svg className="conn-mini-phone-svg" viewBox="0 0 116 116" fill="none">
        <circle cx="58" cy="58" r="52" fill="#d9f9e8" stroke="#8de8bb" strokeWidth="2.5" />
        <g transform="rotate(4 58 58)">
          <rect x="36" y="18" width="44" height="80" rx="10" fill="#101c31" stroke="#4e6485" strokeWidth="2" />
          <rect x="40" y="22" width="36" height="72" rx="7" fill="#0f9f52" />
          <circle cx="58" cy="58" r="12.5" fill="#25d366" stroke="#ffffff" strokeWidth="2.2" />
          <path
            d="M62.5 60.5c-.2-.1-1.3-.6-1.5-.7-.2-.1-.3-.1-.5.1-.1.2-.6.7-.7.9-.1.1-.3.2-.5.1-.2-.1-1-.4-1.8-1.1-.7-.6-1.1-1.3-1.2-1.5-.1-.2 0-.3.1-.5.1-.1.2-.3.3-.4.1-.1.2-.2.2-.4.1-.1 0-.3 0-.4-.1-.1-.5-1.2-.7-1.6-.2-.4-.4-.4-.5-.4h-.4c-.1 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.3c.1.1 1.6 2.4 3.8 3.4.5.2.9.4 1.3.5.5.2 1 .1 1.4.1.4-.1 1.3-.5 1.5-1 .2-.5.2-1 .1-1.1 0-.1-.2-.2-.4-.3Z"
            fill="#ffffff"
          />
        </g>
        {verified && (
          <g>
            <circle cx="88" cy="86" r="14" fill="#17bd66" stroke="#ffffff" strokeWidth="3" />
            <path d="m82 86.2 4 4 8-8.2" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
      </svg>
    </div>
  )
}

export function ConnTelegramOrbVerified() {
  return (
    <div className="conn-tg-orb-verified" aria-hidden="true">
      <svg viewBox="0 0 116 116" fill="none">
        <circle cx="58" cy="58" r="52" fill="#e5f2ff" stroke="#b6dbff" strokeWidth="2.2" />
        <circle cx="58" cy="58" r="39" fill="#1692f6" />
        <path
          d="M74.4 42.2 37.6 56.3c-1.5.6-1.5 2.7.1 3.2l9.1 2.9 3.6 11.1c.5 1.4 2.3 1.8 3.4.7l5.2-5.5 10.3 7.6c1.3.9 3.1.2 3.5-1.4l5.2-29.7c.3-1.8-1.5-3.2-3.6-3Z"
          fill="#ffffff"
        />
        <circle cx="86" cy="85" r="14" fill="#17bd66" stroke="#ffffff" strokeWidth="3" />
        <path d="m80 85.2 4 4 8-8.2" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  )
}

export function ConnRefreshIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 0 0-15.5-6.3L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 15.5 6.3L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  )
}

export function ConnDisconnectIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  )
}

export function ConnLightbulbIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.4 1.5 2.4h4.6c.2-1 .8-1.8 1.5-2.4A6 6 0 0 0 12 3Z" fill="#2094ff" />
      <path d="M12 1v1M4.2 4.2l.8.8M19.8 4.2l-.8.8M2 11h1.2M20.8 11H22" stroke="#2094ff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function ConnLightbulbYellowIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.4 1.5 2.4h4.6c.2-1 .8-1.8 1.5-2.4A6 6 0 0 0 12 3Z" fill="#f5b31a" />
      <path d="M9.5 18h5M10.5 20.5h3" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function ConnPhoneDeviceIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M11 18h2" />
    </svg>
  )
}

export function ConnMegaphoneIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M18.5 4.2 8.5 8.5H5a2.5 2.5 0 0 0 0 5h3.5l10 4.3a1 1 0 0 0 1.4-.9V5.1a1 1 0 0 0-1.4-.9Z" fill="#1582ff" />
      <path d="M7.5 13.5 9 19a1.2 1.2 0 0 0 1.2.9h1.2a1 1 0 0 0 1-1.2l-1-5.2" fill="#0c63d4" />
    </svg>
  )
}

export function ConnEyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

export function ConnShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
    </svg>
  )
}

export function ConnListIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M8 6h13M8 12h13M8 18h13" />
      <circle cx="3.5" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="3.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="3.5" cy="18" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function ConnForwardMiniIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 14 5-5-5-5" />
      <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
    </svg>
  )
}

export function ConnCheckBlueMiniIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#1782ff" />
      <path d="m7.8 12.2 2.8 2.8 5.6-5.8" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function ConnPaperPlaneGraphic() {
  return (
    <svg className="tgm-plane-art" viewBox="0 0 165 86" fill="none" aria-hidden="true">
      <path
        d="M8 74 C 36 82, 54 62, 68 58 C 82 54, 96 66, 114 48"
        stroke="#188aff"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="5 6"
        opacity="0.7"
      />
      <path
        d="M154 12 96 36c-2 .8-2 3.5.1 4.2l14 4.5 5.4 16.4c.7 2 3.3 2.5 4.8.9l7.7-8.2 14.8 10.9c1.9 1.4 4.5.3 5-2l7.9-46.8c.4-2.5-2.1-4.6-1.7-3.9Z"
        fill="#168bff"
      />
      <path d="M110.1 44.7 146 21l-24 29-2 11.5-9.9-16.8Z" fill="#0a5dd4" opacity="0.5" />
    </svg>
  )
}

export function ChannelAvatarBadge({ kind, size = 'md' }: { kind: 'lc' | 'code' | 'rocket'; size?: 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'tgm-ch-avatar tgm-ch-avatar--lg' : 'tgm-ch-avatar'
  return (
    <span className={`${cls} tgm-ch-avatar--${kind}`} aria-hidden="true">
      {kind === 'lc' && (
        <svg viewBox="0 0 64 56" width="58%" height="58%" fill="none">
          <path d="M27.8 5.5h-6.6c-2.6 0-5 1.5-6.1 3.9L5.9 28.8c-1.4 2.9-.8 6.4 1.3 8.8l5.1 5.9c1.3 1.5 3.2 2.4 5.2 2.4h26.4c2.4 0 4.6-1.4 5.7-3.6l3.2-6.4H24.6c-2.6 0-4.3-2.7-3.2-5l9.4-19.6c1.1-2.3-.5-5.8-3-5.8Z" fill="#ffffff" />
          <path d="M36.5 18.2c-2.3 0-4.4 1.3-5.4 3.4l-3.7 7.6h19.6c2.2 0 4.2-1.2 5.2-3.2l2.7-5.4c1.2-2.4-.5-5.2-3.2-5.2H36.5v2.8Z" fill="#c7ecff" />
          <path d="M34.2 35.9h16.6c2.6 0 4.3 2.7 3.1 5l-1.9 3.8c-1.2 2.3-3.5 3.8-6.1 3.8H29.4l4.8-12.6Z" fill="#c7ecff" />
        </svg>
      )}
      {kind === 'code' && (
        <svg viewBox="0 0 24 24" width="56%" height="56%" fill="none" stroke="#64d2ff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />
        </svg>
      )}
      {kind === 'rocket' && (
        <svg viewBox="0 0 24 24" width="56%" height="56%" fill="none">
          <path d="M12 2.5c3.2 2.4 5 6 5 10.2l-5 3.3-5-3.3C7 8.5 8.8 4.9 12 2.5Z" fill="#ffffff" />
          <circle cx="12" cy="9.5" r="2" fill="#0d7eff" />
          <path d="M7 11.5 4.2 14.5l2.8 1M17 11.5l2.8 3-2.8 1M10 16.5 12 21l2-4.5" fill="#ffb830" />
        </svg>
      )}
      <span className="tgm-ch-check">
        <svg width="10" height="10" viewBox="0 0 14 14" fill="none">
          <path d="M2.6 7.4 5.6 10.4 11.4 3.8" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </span>
  )
}
