import { Droplet } from 'lucide-react';

/** Sweety logo: droplet mark + wordmark. `tone="light"` for dark backgrounds. */
export default function Brand({ tone = 'dark', size = 'md', tagline }) {
  return (
    <div className={`brand brand-${tone} brand-${size}`}>
      <span className="brand-mark" aria-hidden="true">
        <Droplet strokeWidth={0} fill="currentColor" />
      </span>
      <span className="brand-text">
        <span className="brand-name">Sweety</span>
        {tagline && <span className="brand-tagline">{tagline}</span>}
      </span>
    </div>
  );
}
