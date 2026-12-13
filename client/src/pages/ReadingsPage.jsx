import { useCallback, useEffect, useState } from 'react';
import ReadingForm from '../components/ReadingForm';
import { api } from '../lib/api';
import { SLOTS, slotLabel } from '../lib/slots';
import { formatDate, todayIso } from '../lib/dates';

export default function ReadingsPage() {
  const today = todayIso();
  const [date, setDate] = useState(today);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editor, setEditor] = useState(null); // { mode: 'add'|'edit', initial, id? }
  const [confirmingId, setConfirmingId] = useState(null); // reading awaiting delete confirmation

  const load = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    setLoadError('');
    try {
      const { data } = await api.get(`/readings?date=${date}`);
      setReadings(data);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  const bySlot = Object.fromEntries(readings.map((r) => [r.slot, r]));

  function openAdd(slot) {
    setEditor({ mode: 'add', initial: { date, slot } });
  }

  function openEdit(reading) {
    setEditor({ mode: 'edit', id: reading.id, initial: reading });
  }

  async function handleSave(values) {
    if (editor.mode === 'edit') await api.put(`/readings/${editor.id}`, values);
    else await api.post('/readings', values);
    setEditor(null);
    await load();
  }

  async function handleDelete(reading) {
    setConfirmingId(null);
    try {
      await api.del(`/readings/${reading.id}`);
      if (editor?.id === reading.id) setEditor(null);
      await load();
    } catch (err) {
      setLoadError(err.message);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Readings</h1>
          <p className="muted">Up to four readings a day, one per time slot.</p>
        </div>
        <label className="date-picker">
          Date
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => {
              setDate(e.target.value);
              setEditor(null);
            }}
          />
        </label>
      </div>

      <p className="day-summary">
        {date && formatDate(date)} · {readings.length} of 4 readings recorded
      </p>
      {loadError && (
        <p className="alert" role="alert">
          {loadError}
        </p>
      )}

      <div className="slot-grid" aria-busy={loading}>
        {SLOTS.map((slot) => {
          const reading = bySlot[slot.key];
          return (
            <article key={slot.key} className={`card slot-card${reading ? '' : ' empty'}`}>
              <div className="slot-name">{slot.label}</div>
              {reading ? (
                <>
                  <div className="slot-value">
                    {reading.value}
                    <small>mg/dl</small>
                  </div>
                  {confirmingId === reading.id ? (
                    <div className="slot-actions" role="group" aria-label="Confirm delete">
                      <span className="confirm-text">Delete this reading?</span>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(reading)}>
                        Yes, delete
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmingId(null)}>
                        No
                      </button>
                    </div>
                  ) : (
                    <div className="slot-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(reading)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setConfirmingId(reading.id)}
                        aria-label={`Delete ${slot.label} reading`}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="slot-empty">No reading yet</div>
                  <div className="slot-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => openAdd(slot.key)}
                      aria-label={`Add ${slot.label} reading`}
                    >
                      + Add
                    </button>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </div>

      {editor && (
        <section className="card panel">
          <h2>
            {editor.mode === 'edit'
              ? `Edit ${slotLabel(editor.initial.slot)} reading`
              : `Add ${slotLabel(editor.initial.slot)} reading`}
          </h2>
          <ReadingForm
            key={`${editor.mode}-${editor.id ?? editor.initial.slot}-${editor.initial.date}`}
            mode={editor.mode}
            initial={editor.initial}
            maxDate={today}
            onSubmit={handleSave}
            onCancel={() => setEditor(null)}
          />
        </section>
      )}
    </>
  );
}
