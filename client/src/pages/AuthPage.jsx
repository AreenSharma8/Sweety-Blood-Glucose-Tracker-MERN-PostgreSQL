import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import Field from '../components/Field';

/** Shared screen for /login and /register. */
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setSubmitting(true);
    try {
      if (isRegister) await register(form.name, form.email, form.password);
      else await login(form.email, form.password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setErrors(err.errors || { general: err.message });
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="brand brand-lg">
          <span className="brand-dot" aria-hidden="true" /> Sweety
        </div>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">
          {isRegister ? 'Track up to four glucose readings a day.' : 'Log in to see your readings and reports.'}
        </p>

        <form onSubmit={handleSubmit} noValidate>
          {errors.general && (
            <p className="alert" role="alert">
              {errors.general}
            </p>
          )}
          {isRegister && (
            <Field id="name" label="Name" error={errors.name}>
              <input id="name" autoComplete="name" value={form.name} onChange={update('name')} />
            </Field>
          )}
          <Field id="email" label="Email" error={errors.email}>
            <input id="email" type="email" autoComplete="email" value={form.email} onChange={update('email')} />
          </Field>
          <Field id="password" label="Password" error={errors.password}>
            <input
              id="password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={form.password}
              onChange={update('password')}
            />
          </Field>
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Please wait…' : isRegister ? 'Sign up' : 'Log in'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? (
            <>
              Already have an account? <Link to="/login">Log in</Link>
            </>
          ) : (
            <>
              New to Sweety? <Link to="/register">Create an account</Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
