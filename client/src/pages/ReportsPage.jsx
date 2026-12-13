import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { formatDate, formatRange, todayIso } from '../lib/dates';

const TABS = [
  { key: 'daily', label: 'Daily', empty: 'No readings on this day.' },
  { key: 'month-to-date', label: 'Month-to-date', empty: 'No readings so far this month.' },
  { key: 'monthly', label: 'Monthly', empty: 'No readings in the previous month.' },
];

function StatCard({ label, value, unit }) {
  return (
    <div className="card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const today = todayIso();
  const [tab, setTab] = useState('daily');
  const [date, setDate] = useState(today);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    setError('');
    api
      .get(`/reports/${tab}?date=${date}`)
      .then((data) => !cancelled && setReport(data))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [tab, date]);

  const current = TABS.find((t) => t.key === tab);
  const stats = report?.type === tab ? report.stats : null;
  const showReport = report && report.type === tab;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reports</h1>
          <p className="muted">Highest, lowest and average readings for a day or a month.</p>
        </div>
        <label className="date-picker">
          Selected date
          <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>

      <div className="tabs" role="tablist" aria-label="Report type">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            className="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="alert" role="alert" style={{ marginTop: '1rem' }}>
          {error}
        </p>
      )}

      {showReport && (
        <>
          <p className="report-range">{formatRange(report.range)}</p>

          {stats ? (
            <>
              <div className="stat-grid">
                <StatCard label="Highest" value={stats.highest} unit="mg/dl" />
                <StatCard label="Lowest" value={stats.lowest} unit="mg/dl" />
                <StatCard label="Average" value={stats.average.toFixed(1)} unit="mg/dl" />
                <StatCard label="Readings" value={stats.count} />
              </div>

              {tab === 'daily' && (
                <section className="card">
                  <h2 style={{ fontSize: '1.05rem', marginBottom: '0.5rem' }}>Readings on {formatDate(report.range.from)}</h2>
                  <ul className="reading-list">
                    {report.readings.map((r) => (
                      <li key={r.id}>
                        <span>{r.slotLabel}</span>
                        <strong>{r.value} mg/dl</strong>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <div className="card empty-state">
              <div className="emoji" aria-hidden="true">
                🩸
              </div>
              <h3>{current.empty}</h3>
              <p>Add a reading on the Readings page and your report will appear here.</p>
            </div>
          )}
        </>
      )}
    </>
  );
}
