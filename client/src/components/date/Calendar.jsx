import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  addDays,
  addMonths,
  dayOfWeek,
  formatLong,
  formatMonthYear,
  monthGrid,
  parseIso,
  todayIso,
  toIso,
} from '../../lib/dates';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Month calendar. Clicking a day highlights it; "Select" (or Enter) confirms.
 * Days after `max` are disabled. `onSelect(iso | null)` is called on confirm,
 * "Today" or "Clear" (only shown when `clearable`).
 */
export default function Calendar({ value, max, clearable = false, onSelect, autoFocus = true }) {
  const today = todayIso();
  const initial = value || (max && max < today ? max : today);
  const [pending, setPending] = useState(value || null);
  const [focused, setFocused] = useState(initial);
  const [view, setView] = useState(() => {
    const { y, m } = parseIso(initial);
    return { y, m };
  });
  const gridRef = useRef(null);
  const shouldFocus = useRef(autoFocus);

  const isDisabled = (iso) => Boolean(max && iso > max);
  const viewIso = toIso(view.y, view.m, 1);
  const weeks = monthGrid(view.y, view.m);
  const nextMonthDisabled = Boolean(max && viewIso.slice(0, 7) >= max.slice(0, 7));

  // keep keyboard focus on the focused day after navigation
  useEffect(() => {
    if (!shouldFocus.current) return;
    gridRef.current?.querySelector(`[data-date="${focused}"]`)?.focus();
  }, [focused, view]);

  function showMonthOf(iso) {
    const { y, m } = parseIso(iso);
    setView({ y, m });
  }

  function moveFocus(iso) {
    shouldFocus.current = true;
    setFocused(iso);
    showMonthOf(iso);
  }

  function changeMonth(n) {
    const target = addMonths(viewIso, n);
    const { y, m } = parseIso(target);
    setView({ y, m });
    shouldFocus.current = false;
  }

  function handleKeyDown(e, iso) {
    const moves = {
      ArrowLeft: () => addDays(iso, -1),
      ArrowRight: () => addDays(iso, 1),
      ArrowUp: () => addDays(iso, -7),
      ArrowDown: () => addDays(iso, 7),
      PageUp: () => addMonths(iso, -1),
      PageDown: () => addMonths(iso, 1),
      Home: () => addDays(iso, -dayOfWeek(iso)),
      End: () => addDays(iso, 6 - dayOfWeek(iso)),
    };
    if (moves[e.key]) {
      e.preventDefault();
      let next = moves[e.key]();
      if (isDisabled(next)) next = max;
      moveFocus(next);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isDisabled(iso)) onSelect(iso);
    }
  }

  return (
    <div className="calendar">
      <div className="calendar-head">
        <button type="button" className="icon-btn icon-btn-sm" onClick={() => changeMonth(-1)} aria-label="Previous month">
          <ChevronLeft size={16} />
        </button>
        <div className="calendar-title" aria-live="polite">
          {formatMonthYear(viewIso)}
        </div>
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          onClick={() => changeMonth(1)}
          aria-label="Next month"
          disabled={nextMonthDisabled}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="calendar-grid" role="grid" aria-label={formatMonthYear(viewIso)} ref={gridRef}>
        <div className="calendar-row" role="row">
          {WEEKDAYS.map((d) => (
            <div key={d} className="calendar-weekday" role="columnheader">
              {d}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div className="calendar-row" role="row" key={week[0]}>
            {week.map((iso) => {
              const outside = parseIso(iso).m !== view.m;
              const disabled = isDisabled(iso);
              const selected = iso === pending;
              const isToday = iso === today;
              return (
                <button
                  key={iso}
                  type="button"
                  role="gridcell"
                  data-date={iso}
                  className={[
                    'calendar-day',
                    outside && 'is-outside',
                    selected && 'is-selected',
                    isToday && 'is-today',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-selected={selected}
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={formatLong(iso)}
                  aria-disabled={disabled || undefined}
                  disabled={disabled}
                  tabIndex={iso === focused ? 0 : -1}
                  onClick={() => {
                    setPending(iso);
                    setFocused(iso);
                    if (outside) showMonthOf(iso);
                  }}
                  onDoubleClick={() => !disabled && onSelect(iso)}
                  onKeyDown={(e) => handleKeyDown(e, iso)}
                >
                  {parseIso(iso).d}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="calendar-foot">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelect(max && max < today ? max : today)}>
          Today
        </button>
        {clearable && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelect(null)}>
            Clear
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary btn-sm calendar-select"
          onClick={() => pending && onSelect(pending)}
          disabled={!pending}
        >
          Select
        </button>
      </div>
    </div>
  );
}
