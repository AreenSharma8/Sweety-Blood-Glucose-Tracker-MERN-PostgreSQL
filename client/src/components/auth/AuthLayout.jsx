import { CircleCheck } from 'lucide-react';
import Brand from '../ui/Brand';
import { GlucoseMeter, MorningScene, TrendLine } from './Illustrations';

const FEATURES = [
  'Log up to four glucose readings daily',
  'View detailed reports and trends',
  'Keep your glucose history organised',
];

function RegisterPanel() {
  return (
    <>
      <h2 className="auth-hero-title">
        Track, Understand
        <br />
        and <span className="accent">Stay in Control</span>
      </h2>
      <p className="auth-hero-text">
        A simple daily log for your blood glucose, with reports that show how your numbers move over days and months.
      </p>
      <ul className="auth-features">
        {FEATURES.map((f) => (
          <li key={f}>
            <CircleCheck size={18} aria-hidden="true" />
            {f}
          </li>
        ))}
      </ul>
      <div className="auth-art">
        <TrendLine className="auth-trend" />
        <GlucoseMeter value="118" className="auth-meter" idPrefix="reg" />
      </div>
    </>
  );
}

function LoginPanel() {
  return (
    <>
      <h2 className="auth-hero-title">
        Small steps
        <br />
        towards a <span className="accent">healthier you</span>
      </h2>
      <p className="auth-hero-text">
        A quick reading with your morning routine keeps your history complete and your reports meaningful.
      </p>
      <div className="auth-art auth-art-scene">
        <MorningScene className="auth-scene" />
      </div>
    </>
  );
}

/** Split-screen shell for /login and /register: brand panel on the left, form on the right. */
export default function AuthLayout({ variant, title, subtitle, children, footer }) {
  return (
    <div className="auth-shell">
      <div className={`auth-frame auth-${variant}`}>
        <aside className="auth-hero">
          <Brand tone="light" size="lg" tagline="Your Daily Glucose Companion" />
          <div className="auth-hero-body">{variant === 'register' ? <RegisterPanel /> : <LoginPanel />}</div>
        </aside>

        <main className="auth-main">
          <div className="auth-form-wrap">
            <div className="auth-form-brand">
              <Brand size="md" />
            </div>
            <h1 className="auth-title">{title}</h1>
            <p className="auth-subtitle">{subtitle}</p>
            {children}
            {footer && <p className="auth-footer">{footer}</p>}
          </div>
        </main>
      </div>
    </div>
  );
}
