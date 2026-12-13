import { useEffect, useId, useRef, useState } from 'react';
import { CalendarDays, ChevronDown } from 'lucide-react';
import Calendar from './Calendar';
import { formatDate } from '../../lib/dates';

/**
 * The app's one date picker: a trigger button that opens a calendar popover.
 * Used by the reading form, the Readings page and the Reports page.
 *
 * - `value` / `onChange(iso | null)`; `max` disables later days.
 * - `label` renders custom trigger text (e.g. a week range); defaults to the date.
 * - `variant="field"` looks like a form input; `"pill"` is the compact header control.
 */
export default function DatePicker({
  id,
  value,
  onChange,
  max,
  clearable = false,
  placeholder = 'Select a date',
  label,
  variant = 'field',
  align = 'start',
  ariaLabel = 'Choose date',
  invalid = false,
  describedBy,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function handleSelect(iso) {
    onChange(iso);
    setOpen(false);
    triggerRef.current?.focus();
  }

  const text = value ? (label ?? formatDate(value)) : placeholder;

  return (
    <div className={`date-picker date-picker-${variant} align-${align}`} ref={rootRef}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className={`date-trigger${value ? '' : ' is-empty'}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-label={`${ariaLabel}: ${value ? formatDate(value) : 'none selected'}`}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      >
        <CalendarDays size={17} aria-hidden="true" />
        <span className="date-trigger-text">{text}</span>
        {variant === 'field' && <ChevronDown size={16} className="date-trigger-chevron" aria-hidden="true" />}
      </button>

      {open && (
        <div className="date-popover" id={popoverId} role="dialog" aria-modal="false" aria-label={ariaLabel}>
          <Calendar value={value} max={max} clearable={clearable} onSelect={handleSelect} />
        </div>
      )}
    </div>
  );
}
