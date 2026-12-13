import { useOutletContext } from 'react-router-dom';
import { ReportsView } from '../ReportsPage';

/** The patient's Daily / Weekly / Month-to-date / Monthly reports, read-only. */
export default function PatientReportsTab() {
  const { patient } = useOutletContext();
  return (
    <ReportsView
      key={patient.id}
      endpoint={`/doctor/patients/${patient.id}/reports`}
      title={null}
      subtitle={null}
      emptyAction={null}
      emptyHint="will appear here once the patient records readings."
    />
  );
}
