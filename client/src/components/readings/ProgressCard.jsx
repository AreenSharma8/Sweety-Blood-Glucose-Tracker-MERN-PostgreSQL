import { MAX_PER_DAY } from '../../lib/slots';

const R = 34;
const CIRC = 2 * Math.PI * R;

function message(count) {
  if (count === 0) return 'No readings recorded for this day yet.';
  if (count === MAX_PER_DAY) return 'You have added all 4 readings for this day.';
  const left = MAX_PER_DAY - count;
  return `${count} of 4 readings recorded. ${left} more to complete the day.`;
}

/** Small line of the day's values in slot order (real data, needs 2+ readings). */
function Sparkline({ values }) {
  if (values.length < 2) return null;
  const min = Math.min(...values) - 10;
  const max = Math.max(...values) + 10;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 200, 50 - ((v - min) / (max - min)) * 44]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return (
    <svg className="progress-spark" viewBox="-6 -2 212 58" aria-hidden="true">
      <path d={`${d} L200 56 L0 56 Z`} className="spark-area" />
      <path d={d} className="spark-line" />
      {pts.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3.5" className="spark-dot" />
      ))}
    </svg>
  );
}

/** Ring + bar showing how many of the 4 daily slots are filled. */
export default function ProgressCard({ readings, dateLabel }) {
  const count = readings.length;
  const pct = count / MAX_PER_DAY;
  return (
    <section className="card progress-card" aria-label="Daily progress">
      <div className="progress-ring" role="img" aria-label={`${count} of 4 readings`}>
        <svg viewBox="0 0 80 80">
          <circle cx="40" cy="40" r={R} className="ring-track" />
          <circle
            cx="40"
            cy="40"
            r={R}
            className={`ring-value${count === MAX_PER_DAY ? ' is-complete' : ''}`}
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - pct)}
          />
        </svg>
        <span className="ring-label">
          <strong>
            {count}/{MAX_PER_DAY}
          </strong>
          <small>Readings</small>
        </span>
      </div>
      <div className="progress-body">
        <h2 className="card-title">Daily progress</h2>
        <p className="card-subtitle">
          {dateLabel} · {message(count)}
        </p>
        <div className="progress-bar" aria-hidden="true">
          <span style={{ width: `${pct * 100}%` }} />
        </div>
      </div>
      <Sparkline values={readings.map((r) => r.value)} />
    </section>
  );
}
