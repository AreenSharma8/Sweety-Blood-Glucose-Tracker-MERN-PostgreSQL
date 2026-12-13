import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ArrowDown, ArrowUp, CalendarCheck, CircleAlert, ClipboardCheck, Droplet, TrendingUp } from 'lucide-react';
import SlotAverageChart from '../../components/doctor/SlotAverageChart';
import ChangeNote from '../../components/doctor/ChangeNote';
import TrendChart from '../../components/reports/TrendChart';
import EmptyState from '../../components/ui/EmptyState';
import SlotIcon from '../../components/readings/SlotIcon';
import { api } from '../../lib/api';
import { eachDay, formatDayMonth, formatLong, formatRange } from '../../lib/dates';

const PERIODS = [7, 30, 90];

function Stat({ icon: Icon, tone, label, value, unit, note }) {
  return (
    <div className={`card stat-card tone-${tone}`}>
      <span className="stat-icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <div className="stat-text">
        <span className="stat-label">{label}</span>
        <span className="stat-value">
          {value}
          {unit && <small>{unit}</small>}
        </span>
        {note && <span className="stat-note">{note}</span>}
      </div>
    </div>
  );
}

/** Daily averages across the whole period (days without readings are gaps). */
function dailySeries(summary) {
  const byDate = Object.fromEntries(summary.daily.map((d) => [d.date, d]));
  return eachDay(summary.range.from, summary.range.to).map((date) => ({ x: date, y: byDate[date]?.average ?? null, day: byDate[date], date }));
}

const trendTicks = (series) => {
  const step = Math.ceil(series.length / 6);
  return series.filter((_, i) => i % step === 0 || i === series.length - 1).map((d) => d.x);
};

const dayTooltip = ({ date, day }) => (
  <>
    <strong>{formatLong(date)}</strong>
    <span className="tt-value">Average {day.average.toFixed(1)} mg/dL</span>
    <span className="tt-meta">
      {day.count} reading{day.count === 1 ? '' : 's'} · range {day.lowest}–{day.highest}
    </span>
  </>
);

/** Doctor overview of one patient for the last 7, 30 or 90 days. */
export default function PatientOverviewPage() {
  const { patient } = useOutletContext();
  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const cache = useRef(new Map());

  useEffect(() => {
    let active = true;
    const key = `${patient.id}|${days}`;
    if (cache.current.has(key)) {
      setSummary(cache.current.get(key));
      return undefined;
    }
    api
      .get(`/doctor/patients/${patient.id}/summary?days=${days}`)
      .then((data) => {
        cache.current.set(key, data);
        if (active) {
          setSummary(data);
          setError('');
        }
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [patient.id, days]);

  const shown = summary && summary.days === days ? summary : null;
  const series = shown ? dailySeries(shown) : [];

  return (
    <section className="overview" aria-label="Overview">
      <div className="report-toolbar">
        <div className="report-tabs" role="tablist" aria-label="Overview period">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              className="report-tab"
              aria-selected={days === p}
              onClick={() => setDays(p)}
            >
              Last {p} days
            </button>
          ))}
        </div>
        {shown && (
          <p className="report-range">
            <strong>{formatRange(shown.range)}</strong>
            <span className="muted"> · compared with {formatRange(shown.previousRange)}</span>
          </p>
        )}
      </div>

      {error && (
        <p className="alert" role="alert">
          <CircleAlert size={16} /> Could not load the overview: {error}
        </p>
      )}

      {!shown && !error && (
        <div className="report-body" aria-busy="true" aria-label="Loading overview">
          <div className="stat-grid">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 96 }} />
            ))}
          </div>
          <div className="skeleton" style={{ height: 320 }} />
        </div>
      )}

      {shown && !shown.stats && (
        <div className="card">
          <EmptyState title={`No readings in the last ${days} days`}>
            {patient.name} has not recorded readings in this period.
          </EmptyState>
        </div>
      )}

      {shown?.stats && (
        <div className="report-body">
          <div className="stat-grid">
            <Stat
              icon={TrendingUp}
              tone="avg"
              label="Average"
              value={shown.stats.average.toFixed(1)}
              unit="mg/dL"
              note={<ChangeNote change={shown.change} days={days} />}
            />
            <Stat icon={ArrowUp} tone="high" label="Highest" value={shown.stats.highest} unit="mg/dL" />
            <Stat icon={ArrowDown} tone="low" label="Lowest" value={shown.stats.lowest} unit="mg/dL" />
            <Stat
              icon={Droplet}
              tone="count"
              label="Readings"
              value={`${shown.consistency.recorded} / ${shown.consistency.expected}`}
              note="recorded / expected"
            />
          </div>

          <div className="report-grid">
            <section className="card chart-card">
              <h2 className="card-title">Average by time slot</h2>
              <p className="card-subtitle">How readings differ across the day in this period</p>
              <SlotAverageChart bySlot={shown.bySlot} />
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th scope="col">Time slot</th>
                      <th scope="col">Readings</th>
                      <th scope="col">Average</th>
                      <th scope="col">Lowest</th>
                      <th scope="col">Highest</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.bySlot.map((s) => (
                      <tr key={s.slot}>
                        <th scope="row">
                          <span className="slot-cell">
                            <SlotIcon slot={s.slot} size="sm" /> {s.slotLabel}
                          </span>
                        </th>
                        <td>
                          {s.stats?.count ?? 0} / {s.expected}
                        </td>
                        <td>{s.stats ? s.stats.average.toFixed(1) : '—'}</td>
                        <td>{s.stats?.lowest ?? '—'}</td>
                        <td>{s.stats?.highest ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card">
              <h2 className="card-title">Logging consistency</h2>
              <p className="card-subtitle">How regularly readings were recorded</p>
              <div className="consistency">
                <div className="consistency-figure">
                  <strong>{shown.consistency.percent}%</strong>
                  <span className="muted">of expected readings recorded</span>
                </div>
                <div className="progress-bar consistency-bar" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, shown.consistency.percent)}%` }} />
                </div>
              </div>
              <dl className="insights">
                <div className="insight-row">
                  <dt>
                    <CalendarCheck size={16} aria-hidden="true" /> Days with readings
                  </dt>
                  <dd>
                    {shown.consistency.daysWithReadings} of {shown.consistency.daysInRange}
                  </dd>
                </div>
                <div className="insight-row">
                  <dt>
                    <ClipboardCheck size={16} aria-hidden="true" /> Complete days (all 4)
                  </dt>
                  <dd>
                    {shown.consistency.completeDays} of {shown.consistency.daysInRange}
                  </dd>
                </div>
                {shown.bySlot.map((s) => (
                  <div key={s.slot} className="insight-row">
                    <dt>
                      <SlotIcon slot={s.slot} size="sm" /> {s.slotLabel} missed
                    </dt>
                    <dd>{s.missed}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          <section className="card chart-card">
            <h2 className="card-title">Daily average trend</h2>
            <p className="card-subtitle">Average glucose per day; days without readings are skipped</p>
            <TrendChart
              data={series}
              xTicks={trendTicks(series)}
              xTickFormatter={formatDayMonth}
              renderTooltip={dayTooltip}
              ariaLabel={`Line chart of daily average glucose from ${formatRange(shown.range)}`}
            />
          </section>
        </div>
      )}
    </section>
  );
}

