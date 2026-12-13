import { useState } from 'react';
import Field from './Field';
import { SLOTS } from '../lib/slots';

/**
 * Add/edit form for a single reading. `onSubmit` receives { date, slot, value }
 * and may throw an ApiError whose `errors` map is shown next to the fields.
 * The only client-side check is "value required"; the server enforces every rule.
 */
export default function ReadingForm({ mode = 'add', initial, maxDate, onSubmit, onCancel }) {
  const [values, setValues] = useState({
    date: initial?.date ?? '',
    slot: initial?.slot ?? SLOTS[0].key,
    value: initial?.value != null ? String(initial.value) : '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined, general: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (values.value.trim() === '') {
      setErrors({ value: 'Please enter a glucose value.' });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      await onSubmit({ date: values.date, slot: values.slot, value: values.value.trim() });
    } catch (err) {
      setErrors(err.errors || { general: err.message });
      setSubmitting(false);
    }
  }

  const describedBy = (field) => (errors[field] ? `reading-${field}-error` : undefined);

  return (
    <form onSubmit={handleSubmit} noValidate aria-label={mode === 'edit' ? 'Edit reading' : 'Add reading'}>
      {errors.general && (
        <p className="alert" role="alert">
          {errors.general}
        </p>
      )}
      <div className="form-row">
        <Field id="reading-date" label="Date" error={errors.date}>
          <input
            id="reading-date"
            type="date"
            max={maxDate}
            value={values.date}
            onChange={update('date')}
            aria-invalid={!!errors.date}
            aria-describedby={describedBy('date')}
          />
        </Field>
        <Field id="reading-slot" label="Time slot" error={errors.slot}>
          <select
            id="reading-slot"
            value={values.slot}
            onChange={update('slot')}
            aria-invalid={!!errors.slot}
            aria-describedby={describedBy('slot')}
          >
            {SLOTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="reading-value" label="Glucose (mg/dl)" error={errors.value}>
          <input
            id="reading-value"
            type="number"
            inputMode="numeric"
            step="1"
            placeholder="e.g. 110"
            value={values.value}
            onChange={update('value')}
            aria-invalid={!!errors.value}
            aria-describedby={describedBy('value')}
          />
        </Field>
      </div>
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Add reading'}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
