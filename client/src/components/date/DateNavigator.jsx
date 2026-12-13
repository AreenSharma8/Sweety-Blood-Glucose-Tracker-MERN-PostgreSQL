import { ChevronLeft, ChevronRight } from 'lucide-react';
import DatePicker from './DatePicker';
import { addDays } from '../../lib/dates';

/**
 * Header control: ‹ [calendar trigger] › plus an optional "Today" button.
 * `step(date, direction)` returns the previous/next date (defaults to ±1 day).
 * The next button is disabled when stepping would pass `max`.
 */
export default function DateNavigator({
  value,
  onChange,
  max,
  label,
  step = (iso, dir) => addDays(iso, dir),
  showToday = false,
  today,
  periodName = 'day',
}) {
  const prev = step(value, -1);
  const next = step(value, 1);
  const nextDisabled = !next || (max && value >= max); // stepping past max clamps to max

  return (
    <div className="date-nav">
      <button type="button" className="icon-btn" onClick={() => onChange(prev)} aria-label={`Previous ${periodName}`}>
        <ChevronLeft size={18} />
      </button>
      <DatePicker variant="pill" value={value} onChange={(d) => d && onChange(d)} max={max} label={label} align="end" />
      <button
        type="button"
        className="icon-btn"
        onClick={() => onChange(max && next > max ? max : next)}
        disabled={nextDisabled}
        aria-label={`Next ${periodName}`}
      >
        <ChevronRight size={18} />
      </button>
      {showToday && (
        <button type="button" className="btn btn-soft btn-sm date-nav-today" onClick={() => onChange(today)} disabled={value === today}>
          Today
        </button>
      )}
    </div>
  );
}
