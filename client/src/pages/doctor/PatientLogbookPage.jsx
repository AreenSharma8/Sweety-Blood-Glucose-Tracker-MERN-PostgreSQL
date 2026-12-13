import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CircleAlert, Download } from 'lucide-react';
import EmptyState from '../../components/ui/EmptyState';
import { api } from '../../lib/api';
import { SLOTS } from '../../lib/slots';
import { addMonths, formatMonthYear, formatWeekday, parseIso, todayIso } from '../../lib/dates';
import { downloadCsv, logbookToCsv } from '../../lib/csv';

const fmt = (v) => (v == null ? '—' : v);
const fileSlug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

/** A month of readings as a table: one row per day, one column per slot. */
export default function PatientLogbookPage() {
  const { patient } = useOutletContext();
  const thisMonth = todayIso().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [logbook, setLogbook] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get(`/doctor/patients/${patient.id}/logbook?month=${month}`)
      .then((data) => {
        if (active) {
          setLogbook(data);
          setError('');
        }
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [patient.id, month]);

  const shift = (n) => setMonth(addMonths(`${month}-01`, n).slice(0, 7));
  const shown = logbook && logbook.month === month ? logbook : null;
  const label = formatMonthYear(`${month}-01`);

  function handleDownload() {
    downloadCsv(`sweety-logbook-${fileSlug(patient.name)}-${month}.csv`, logbookToCsv(shown, SLOTS));
  }

  return (
    <section className="logbook" aria-label="Logbook">
      <div className="report-toolbar">
        <div className="date-nav">
          <button type="button" className="icon-btn" onClick={() => shift(-1)} aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>
          <span className="month-label" aria-live="polite">
            {label}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => shift(1)}
            disabled={month >= thisMonth}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => setMonth(thisMonth)}
            disabled={month === thisMonth}
          >
            This month
          </button>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleDownload}
          disabled={!shown?.stats}
        >
          <Download size={15} aria-hidden="true" /> Download CSV
        </button>
      </div>

      {error && (
        <p className="alert" role="alert">
          <CircleAlert size={16} /> Could not load the logbook: {error}
        </p>
      )}

      {!shown && !error && <div className="skeleton" style={{ height: 420 }} aria-busy="true" aria-label="Loading logbook" />}

      {shown && !shown.stats && (
        <div className="card">
          <EmptyState title={`No readings in ${label}`}>{patient.name} has no readings recorded in this month.</EmptyState>
        </div>
      )}

      {shown?.stats && (
        <div className="card logbook-card">
          <div className="table-wrap logbook-wrap">
            <table className="data-table logbook-table">
              <caption className="visually-hidden">
                {patient.name}: readings for {label} in mg/dL
              </caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  {SLOTS.map((s) => (
                    <th key={s.key} scope="col">
                      {s.label}
                    </th>
                  ))}
                  <th scope="col">Day average</th>
                </tr>
              </thead>
              <tbody>
                {shown.rows.map((r) => (
                  <tr key={r.date} className={r.count === 0 ? 'is-empty' : undefined}>
                    <th scope="row">
                      <span className="logbook-date">
                        {parseIso(r.date).d}
                        <small>{formatWeekday(r.date)}</small>
                      </span>
                    </th>
                    {SLOTS.map((s) => (
                      <td key={s.key}>{fmt(r.values[s.key])}</td>
                    ))}
                    <td className="logbook-avg">{r.average == null ? '—' : r.average.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Average</th>
                  {shown.bySlot.map((s) => (
                    <td key={s.slot}>{s.stats ? s.stats.average.toFixed(1) : '—'}</td>
                  ))}
                  <td className="logbook-avg">{shown.stats.average.toFixed(1)}</td>
                </tr>
                <tr>
                  <th scope="row">Readings</th>
                  {shown.bySlot.map((s) => (
                    <td key={s.slot}>{s.stats?.count ?? 0}</td>
                  ))}
                  <td className="logbook-avg">{shown.stats.count}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
