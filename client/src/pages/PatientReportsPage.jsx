import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Eye } from 'lucide-react';
import { ReportsView } from './ReportsPage';
import EmptyState from '../components/ui/EmptyState';
import { api } from '../lib/api';

/** A doctor's read-only view of one assigned patient's reports. */
export default function PatientReportsPage() {
  const { patientId } = useParams();
  const [patient, setPatient] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    setPatient(null);
    setNotFound(false);
    api
      .get(`/doctor/patients/${patientId}`)
      .then(({ patient: p }) => setPatient(p))
      .catch(() => setNotFound(true));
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
    <ReportsView
      key={patientId}
      endpoint={`/doctor/patients/${patientId}/reports`}
      title={`${patient.name}'s reports`}
      eyebrow={
        <>
          {back}
          <span className="readonly-badge">
            <Eye size={13} aria-hidden="true" /> Read-only
          </span>
        </>
      }
      subtitle={patient.email}
      emptyAction={null}
      emptyHint="will appear here once the patient records readings."
    />
  );
}
