import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, ChartColumn, Eye, LayoutDashboard } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import { api } from '../../lib/api';

const VIEWS = [
  { to: '', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: 'reports', label: 'Reports', icon: ChartColumn },
  { to: 'logbook', label: 'Logbook', icon: BookOpen },
];

/** Doctor's view of one assigned patient: header + Overview / Reports / Logbook. */
export default function PatientLayout() {
  const { patientId } = useParams();
  const [patient, setPatient] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get(`/doctor/patients/${patientId}`)
      .then(({ patient: p }) => active && setPatient(p))
      .catch(() => active && setNotFound(true));
    return () => {
      active = false;
    };
  }, [patientId]);

  const back = (
    <Link to="/patients" className="back-link">
      <ArrowLeft size={15} aria-hidden="true" /> All patients
    </Link>
  );

  if (notFound) {
    return (
      <div className="page">
        <div>{back}</div>
        <div className="card">
          <EmptyState title="Patient not found">This patient is not assigned to you.</EmptyState>
        </div>
      </div>
    );
  }

  if (!patient) return <p className="page-loading">Loading patient…</p>;

  return (
    <div className="page">
      <PageHeader
        title={patient.name}
        subtitle={patient.email}
        eyebrow={
          <>
            {back}
            <span className="readonly-badge">
              <Eye size={13} aria-hidden="true" /> Read-only
            </span>
          </>
        }
      />
      <nav className="patient-views" aria-label={`${patient.name} reports`}>
        {VIEWS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={label} to={to} end={end} className="patient-view-link">
            <Icon size={16} aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <Suspense fallback={<p className="page-loading">Loading…</p>}>
        <Outlet context={{ patient }} />
      </Suspense>
    </div>
  );
}
