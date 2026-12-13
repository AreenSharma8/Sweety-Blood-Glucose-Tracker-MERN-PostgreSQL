import { useState } from 'react';
import { CalendarDays, Clock, Droplet } from 'lucide-react';
import Field, { describedBy } from '../Field';
import DatePicker from '../date/DatePicker';
import { SLOTS } from '../../lib/slots';
import { validateReading } from '../../lib/validation';

const emptyValues = (initial) => ({
  date: initial?.date ?? '',
  slot: initial?.slot ?? SLOTS[0].key,
  value: initial?.value != null ? String(initial.value) : '',
});

/**
 * Add/edit form for one reading. `onSubmit({ date, slot, value })` may throw an
 * ApiError whose `errors` map is shown next to the matching fields. Client checks
 * use the same messages as the server; the server still enforces every rule.
 */
export default function ReadingForm({ mode = 'add', initial, maxDate, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => emptyValues(initial));
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const isEdit = mode === 'edit';

  const set = (field, value) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((errs) => ({ ...errs, [field]: undefined, general: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateReading(values, maxDate);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      await onSubmit({ date: values.date, slot: values.slot, value: values.value.trim() });
    } catch (err) {
      setErrors(err.errors || { general: err.message });
      setSubmitting(false);
    }
  }

  function handleClear() {
    setValues({ ...emptyValues(initial), value: '' });
    setErrors({});
  }

  return (
    <form className="reading-form" onSubmit={handleSubmit} noValidate aria-label={isEdit ? 'Edit reading' : 'Add reading'}>
      {errors.general && (
        <p className="alert" role="alert">
          {errors.general}
        </p>
      )}
      <div className="form-grid">
        <Field id="reading-date" label="Date" icon={CalendarDays} error={errors.date}>
          <DatePicker
            id="reading-date"
            value={values.date || null}
            onChange={(d) => set('date', d ?? '')}
            max={maxDate}
            clearable
            ariaLabel="Date"
            invalid={!!errors.date}
            describedBy={describedBy('reading-date', { error: errors.date })}
          />
        </Field>
        <Field id="reading-slot" label="Time slot" icon={Clock} error={errors.slot}>
          <select
            id="reading-slot"
            className="select"
            value={values.slot}
            onChange={(e) => set('slot', e.target.value)}
            aria-invalid={!!errors.slot}
            aria-describedby={describedBy('reading-slot', { error: errors.slot })}
          >
            {SLOTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="reading-value" label="Glucose value" icon={Droplet} error={errors.value}>
          <div className="input-group">
            <input
              id="reading-value"
              className="input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="e.g. 110"
              value={values.value}
              onChange={(e) => set('value', e.target.value)}
              aria-invalid={!!errors.value}
              aria-describedby={describedBy('reading-value', { error: errors.value })}
            />
            <span className="input-suffix">mg/dL</span>
          </div>
        </Field>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting && <span className="spinner" aria-hidden="true" />}
          {isEdit ? 'Update Reading' : 'Save Reading'}
        </button>
        {isEdit ? (
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        ) : (
          <button type="button" className="btn btn-secondary" onClick={handleClear} disabled={submitting}>
            Clear
          </button>
        )}
      </div>
    </form>
  );
}
