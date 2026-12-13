/* Hand-drawn SVG illustrations for the auth screens (no external images). */

/** A handheld glucose meter showing a reading. */
export function GlucoseMeter({ value = '118', className = '', idPrefix = 'gm' }) {
  const body = `${idPrefix}-body`;
  const screen = `${idPrefix}-screen`;
  return (
    <svg className={className} viewBox="0 0 200 270" role="img" aria-label={`Glucose meter showing ${value} mg/dl`}>
      <defs>
        <linearGradient id={body} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffb3cb" />
          <stop offset="0.55" stopColor="#f0709a" />
          <stop offset="1" stopColor="#c92a62" />
        </linearGradient>
        <linearGradient id={screen} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a1a2a" />
          <stop offset="1" stopColor="#1d0d16" />
        </linearGradient>
      </defs>
      <ellipse cx="104" cy="258" rx="72" ry="9" fill="#000" opacity="0.18" />
      <rect x="82" y="2" width="36" height="16" rx="4" fill="#b81f55" />
      <rect x="20" y="12" width="160" height="236" rx="44" fill={`url(#${body})`} />
      <rect x="30" y="22" width="140" height="216" rx="36" fill="#fff" opacity="0.14" />
      <rect x="42" y="42" width="116" height="120" rx="24" fill={`url(#${screen})`} />
      <rect x="48" y="48" width="104" height="22" rx="11" fill="#fff" opacity="0.06" />
      <text x="100" y="114" textAnchor="middle" fill="#fff" fontSize="48" fontWeight="700" fontFamily="Inter, sans-serif">
        {value}
      </text>
      <text x="100" y="140" textAnchor="middle" fill="#f7cfdd" fontSize="15" fontStyle="italic" fontFamily="Inter, sans-serif">
        mg/dl
      </text>
      <circle cx="100" cy="200" r="19" fill="#ffd6e3" opacity="0.9" />
      <circle cx="100" cy="200" r="12" fill="none" stroke="#c92a62" strokeWidth="2.5" opacity="0.6" />
    </svg>
  );
}

/** Decorative glucose trend / heartbeat line. */
export function TrendLine({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M0 62 C 30 62, 40 58, 60 60 S 90 66, 105 60 L 120 60 L 132 30 L 146 84 L 160 18 L 174 66 L 186 56 C 210 50, 230 64, 255 58 S 300 40, 330 52 S 380 60, 400 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Calm "morning routine" scene for the login screen: mug, meter and a plant. */
export function MorningScene({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 360 250" role="img" aria-label="A coffee mug, a glucose meter showing 110 mg/dl and a plant">
      <defs>
        <linearGradient id="ms-table" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ms-mug" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fbeef3" />
          <stop offset="1" stopColor="#e9c9d6" />
        </linearGradient>
        <linearGradient id="ms-pot" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f3e6ea" />
          <stop offset="1" stopColor="#d9bfc9" />
        </linearGradient>
      </defs>

      {/* table */}
      <rect x="0" y="206" width="360" height="44" fill="url(#ms-table)" />
      <line x1="0" y1="206" x2="360" y2="206" stroke="#fff" strokeOpacity="0.25" />

      {/* steam */}
      <g fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round">
        <path d="M58 118 c-8 -12 8 -18 0 -30" />
        <path d="M76 112 c-8 -12 8 -18 0 -30" />
      </g>

      {/* mug */}
      <path d="M36 134 h66 v54 a20 20 0 0 1 -20 20 h-26 a20 20 0 0 1 -20 -20 z" fill="url(#ms-mug)" />
      <path d="M102 146 h8 a14 14 0 0 1 0 28 h-8" fill="none" stroke="#e9c9d6" strokeWidth="7" />
      <ellipse cx="69" cy="134" rx="33" ry="6" fill="#7a3a24" />
      <ellipse cx="69" cy="134" rx="33" ry="6" fill="none" stroke="#fbeef3" strokeWidth="2" />

      {/* meter */}
      <g transform="translate(140 96) rotate(-6)">
        <rect x="0" y="0" width="84" height="112" rx="22" fill="#f4f1f3" />
        <rect x="10" y="12" width="64" height="58" rx="12" fill="#2a1620" />
        <text x="42" y="47" textAnchor="middle" fill="#fff" fontSize="24" fontWeight="700" fontFamily="Inter, sans-serif">
          110
        </text>
        <text x="42" y="62" textAnchor="middle" fill="#f7cfdd" fontSize="9" fontStyle="italic" fontFamily="Inter, sans-serif">
          mg/dl
        </text>
        <circle cx="42" cy="90" r="10" fill="#e4dde1" />
        <circle cx="42" cy="90" r="6" fill="none" stroke="#b9aab2" strokeWidth="1.5" />
      </g>
      <ellipse cx="184" cy="212" rx="46" ry="5" fill="#000" opacity="0.18" />

      {/* plant */}
      <g>
        <path d="M282 98 C 262 70, 266 44, 276 28 C 290 52, 292 78, 286 100 Z" fill="#6f9a52" />
        <path d="M288 104 C 300 70, 322 56, 340 54 C 334 80, 314 100, 292 108 Z" fill="#83ad62" />
        <path d="M280 106 C 256 92, 240 72, 236 54 C 258 60, 276 80, 284 104 Z" fill="#5d8a45" />
        <path d="M290 112 C 306 96, 330 92, 348 98 C 332 114, 310 120, 292 118 Z" fill="#6f9a52" />
        <path d="M284 108 L 284 150" stroke="#4f7a3a" strokeWidth="3" />
        <path d="M252 150 h64 l-8 56 h-48 z" fill="url(#ms-pot)" />
        <rect x="248" y="144" width="72" height="12" rx="4" fill="#efe1e7" />
      </g>
    </svg>
  );
}
