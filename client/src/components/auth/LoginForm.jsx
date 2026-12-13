import { useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import Field, { describedBy } from '../Field';
import PasswordInput from './PasswordInput';
import { validateLogin } from '../../lib/validation';

/** Log-in form. `onSubmit({ email, password, rememberMe })` may throw an ApiError. */
export default function LoginForm({ onSubmit }) {
  const [form, setForm] = useState({ email: '', password: '', rememberMe: false });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => {
    const value = field === 'rememberMe' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((errs) => ({ ...errs, [field]: undefined, general: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateLogin(form);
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
    <form onSubmit={handleSubmit} noValidate aria-label="Log in">
      {errors.general && (
        <p className="alert" role="alert">
          {errors.general}
        </p>
      )}
      <Field id="email" label="Email" icon={Mail} error={errors.email}>
        <input
          id="email"
          className="input"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
          value={form.email}
          onChange={update('email')}
          aria-invalid={!!errors.email}
          aria-describedby={describedBy('email', { error: errors.email })}
        />
      </Field>
      <Field id="password" label="Password" icon={Lock} error={errors.password}>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={form.password}
          onChange={update('password')}
          aria-invalid={!!errors.password}
          aria-describedby={describedBy('password', { error: errors.password })}
        />
      </Field>
      <div className="auth-row">
        <label className="checkbox">
          <input type="checkbox" checked={form.rememberMe} onChange={update('rememberMe')} />
          Remember me for 30 days
        </label>
      </div>
      <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
        {submitting && <span className="spinner" aria-hidden="true" />}
        {submitting ? 'Logging in…' : 'Log In'}
      </button>
    </form>
  );
}
