import { useId } from 'react';

/**
 * The Sweety mark: a glucose droplet with a heartbeat line, an orbit ring and a small heart.
 * Colours come from CSS custom properties so the mark adapts to light and dark backgrounds.
 */
export function LogoMark({ className }) {
  // Unique gradient id per instance: a duplicated id inside a hidden copy (e.g. the mobile
  // sidebar header) would leave every other copy without its gradient.
  const gradientId = `sweety-drop-${useId().replace(/:/g, '')}`;

  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradientId} x1="0.2" y1="0.1" x2="0.85" y2="0.95">
          <stop offset="0" style={{ stopColor: 'var(--logo-drop-from)' }} />
          <stop offset="1" style={{ stopColor: 'var(--logo-drop-to)' }} />
        </linearGradient>
      </defs>
      {/* back half of the ring, behind the droplet */}
      <ellipse
        cx="47"
        cy="70"
        rx="46"
        ry="13"
        transform="rotate(-20 47 70)"
        fill="none"
        strokeWidth="4"
        style={{ stroke: 'var(--logo-ring)' }}
      />
      <path
        d="M47 5C38 20 15 40 15 63c0 18 14 32 32 32s32-14 32-32C79 40 56 20 47 5Z"
        fill={`url(#${gradientId})`}
      />
      <path
        d="M38 30c-7 10-11 17-11 24 0 4 4 4 6 0 3-8 7-16 9-25-1-2-3-1-4 1Z"
        fill="#fff"
        opacity="0.28"
      />
      <polyline
        points="24,62 34,62 37.5,56 41.5,69 46,45 51,77 55,58 58.5,63 70,63"
        fill="none"
        stroke="#fff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* front half of the ring, over the droplet */}
      <path
        d="M1 70a46 13 0 0 0 92 0"
        transform="rotate(-20 47 70)"
        fill="none"
        strokeWidth="4"
        strokeLinecap="round"
        style={{ stroke: 'var(--logo-ring)' }}
      />
      <path
        d="M66 26c-8-6-10-11-7-14 2-2 5-2 7 1 2-3 5-3 7-1 3 3 1 8-7 14Z"
        style={{ fill: 'var(--logo-heart)' }}
      />
    </svg>
  );
}

/** Sweety logo: mark + wordmark. `tone="light"` for dark backgrounds. */
export default function Brand({ tone = 'dark', size = 'md', tagline }) {
  return (
    <div className={`brand brand-${tone} brand-${size}`}>
      <span className="brand-mark">
        <LogoMark />
      </span>
      <span className="brand-text">
        <span className="brand-name">Sweety</span>
        {tagline && <span className="brand-tagline">{tagline}</span>}
      </span>
    </div>
  );
}
