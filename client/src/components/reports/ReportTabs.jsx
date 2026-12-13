import { PERIODS } from '../../lib/reportPeriods';

/** Daily | Weekly | Month-to-date | Monthly. Arrow keys move between tabs. */
export default function ReportTabs({ value, onChange }) {
  function onKeyDown(e) {
    const i = PERIODS.findIndex((p) => p.key === value);
    const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = PERIODS[(i + delta + PERIODS.length) % PERIODS.length];
    onChange(next.key);
    document.getElementById(`tab-${next.key}`)?.focus();
  }

  return (
    <div className="report-tabs" role="tablist" aria-label="Report period" onKeyDown={onKeyDown}>
      {PERIODS.map((p) => (
        <button
          key={p.key}
          id={`tab-${p.key}`}
          type="button"
          role="tab"
          className="report-tab"
          aria-selected={value === p.key}
          aria-controls="report-panel"
          tabIndex={value === p.key ? 0 : -1}
          onClick={() => onChange(p.key)}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}
