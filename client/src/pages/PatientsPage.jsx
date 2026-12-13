import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, CircleAlert, ClipboardCheck, Search, TrendingUp, Users } from 'lucide-react';
import ChangeNote from '../components/doctor/ChangeNote';
import PageHeader from '../components/layout/PageHeader';
import EmptyState from '../components/ui/EmptyState';
import { api } from '../lib/api';
import { formatDate } from '../lib/dates';

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

// Sort options for the patient list. Patients without data always go last.
const SORTS = {
  name: { label: 'Name (A–Z)', compare: (a, b) => a.name.localeCompare(b.name) },
  average: {
    label: 'Highest 30-day average',
    compare: (a, b) => (b.recent.average ?? -Infinity) - (a.recent.average ?? -Infinity),
  },
  logged: { label: 'Least logged', compare: (a, b) => a.recent.loggedPercent - b.recent.loggedPercent },
  lastReading: {
    label: 'Longest since last reading',
    compare: (a, b) => (a.lastReadingDate ?? '').localeCompare(b.lastReadingDate ?? ''),
  },
};

/** Doctor home: the patients assigned to this doctor, searchable and sortable. */
export default function PatientsPage() {
  const [patients, setPatients] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name');

  useEffect(() => {
    api
      .get('/doctor/patients')
      .then(({ data }) => setPatients(data))
      .catch((err) => setError(err.message));
  }, []);

  const visible = useMemo(() => {
    if (!patients) return [];
    const q = query.trim().toLowerCase();
    const matches = q
      ? patients.filter((p) => p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q))
      : patients;
    return [...matches].sort(SORTS[sort].compare);
  }, [patients, query, sort]);

  return (
    <div className="page">
      <PageHeader title="Patients" subtitle="Patients assigned to you. You can view their reports; only they can change their readings." />

      {error && (
        <p className="alert" role="alert">
          <CircleAlert size={16} /> {error}
        </p>
      )}

      {!patients && !error && (
        <div className="patient-grid" aria-busy="true" aria-label="Loading patients">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton" style={{ height: 150 }} />
          ))}
        </div>
      )}

      {patients && patients.length === 0 && (
        <div className="card">
          <EmptyState title="No patients assigned yet" icon={Users}>
            Once a patient is assigned to you, they will appear here with their reports.
          </EmptyState>
        </div>
      )}

      {patients && patients.length > 0 && (
        <div className="patient-toolbar">
          <label className="patient-search">
            <span className="visually-hidden">Search patients</span>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              className="input"
              placeholder="Search by name or email"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="patient-sort">
            <span className="visually-hidden">Sort patients</span>
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <p className="patient-count muted" aria-live="polite">
            {visible.length === patients.length
              ? `${patients.length} ${patients.length === 1 ? 'patient' : 'patients'}`
              : `${visible.length} of ${patients.length} patients`}
          </p>
        </div>
      )}

      {patients && patients.length > 0 && visible.length === 0 && (
        <div className="card">
          <EmptyState title="No matching patients" icon={Search}>
            No patient name or email matches “{query.trim()}”.
          </EmptyState>
        </div>
      )}

      {visible.length > 0 && (
        <ul className="patient-grid">
          {visible.map((p) => (
            <li key={p.id} className="card patient-card">
              <div className="patient-head">
                <span className="avatar avatar-lg" aria-hidden="true">
                  {initials(p.name)}
                </span>
                <div className="patient-id">
                  <h2>{p.name}</h2>
                  <span className="muted">{p.email}</span>
                </div>
              </div>
              <dl className="patient-meta">
                <div>
                  <dt>
                    <TrendingUp size={14} aria-hidden="true" /> {p.recent.days}-day average
                  </dt>
                  <dd>{p.recent.average == null ? '—' : `${p.recent.average.toFixed(1)} mg/dL`}</dd>
                </div>
                <div>
                  <dt>
                    <ClipboardCheck size={14} aria-hidden="true" /> Logged ({p.recent.days} days)
                  </dt>
                  <dd>
                    {p.recent.loggedPercent}% <span className="muted">({p.recent.readings} readings)</span>
                  </dd>
                </div>
                <div className="patient-meta-wide">
                  <dt>
                    <CalendarClock size={14} aria-hidden="true" /> Last reading
                  </dt>
                  <dd>{p.lastReadingDate ? formatDate(p.lastReadingDate) : 'None yet'}</dd>
                </div>
              </dl>
              {p.recent.average != null && <ChangeNote change={p.recent.change} days={p.recent.days} />}
              <Link to={`/patients/${p.id}`} className="btn btn-primary btn-block">
                View patient <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
