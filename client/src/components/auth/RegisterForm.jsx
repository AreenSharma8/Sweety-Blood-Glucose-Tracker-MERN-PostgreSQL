import { useState } from 'react';
import { Lock, Mail, User } from 'lucide-react';
import Field, { describedBy } from '../Field';
import PasswordInput from './PasswordInput';
import { validateRegister } from '../../lib/validation';

const PASSWORD_HINT = 'At least 8 characters. Use a mix of letters, numbers and symbols for a stronger password.';

/** Sign-up form. `onSubmit({ name, email, password })` may throw an ApiError. */
export default function RegisterForm({ onSubmit }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => {
    const next = { ...form, [field]: e.target.value };
    setForm(next);
    // re-validate a field the user has already left, so errors clear as they type
    if (touched[field]) setErrors((errs) => ({ ...errs, [field]: validateRegister(next)[field], general: undefined }));
  };

  const blur = (field) => () => {
    setTouched((t) => ({ ...t, [field]: true }));
    if (form[field]) setErrors((errs) => ({ ...errs, [field]: validateRegister(form)[field] }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateRegister(form);
    setTouched({ name: true, email: true, password: true });
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    try {
      await onSubmit(form);
    } catch (err) {
      setErrors(err.errors || { general: err.message });
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Create account">
      {errors.general && (
        <p className="alert" role="alert">
          {errors.general}
        </p>
      )}
      <Field id="name" label="Full name" icon={User} error={errors.name}>
        <input
          id="name"
          className="input"
          autoComplete="name"
          placeholder="Enter your full name"
          value={form.name}
          onChange={update('name')}
          onBlur={blur('name')}
          aria-invalid={!!errors.name}
          aria-describedby={describedBy('name', { error: errors.name })}
        />
      </Field>
      <Field id="email" label="Email" icon={Mail} error={errors.email}>
        <input
          id="email"
          className="input"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
          value={form.email}
          onChange={update('email')}
          onBlur={blur('email')}
          aria-invalid={!!errors.email}
          aria-describedby={describedBy('email', { error: errors.email })}
        />
      </Field>
      <Field id="password" label="Password" icon={Lock} hint={PASSWORD_HINT} error={errors.password}>
        <PasswordInput
          id="password"
          autoComplete="new-password"
          placeholder="Create a strong password"
          value={form.password}
          onChange={update('password')}
          onBlur={blur('password')}
          aria-invalid={!!errors.password}
          aria-describedby={describedBy('password', { error: errors.password, hint: PASSWORD_HINT })}
        />
      </Field>
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
        {submitting && <span className="spinner" aria-hidden="true" />}
        {submitting ? 'Creating account…' : 'Sign Up'}
      </button>
    </form>
  );
}
