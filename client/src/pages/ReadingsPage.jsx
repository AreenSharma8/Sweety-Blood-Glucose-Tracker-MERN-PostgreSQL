import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleAlert, Info, Plus, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import PageHeader from '../components/layout/PageHeader';
import DateNavigator from '../components/date/DateNavigator';
import ProgressCard from '../components/readings/ProgressCard';
import ReadingCard from '../components/readings/ReadingCard';
import ReadingForm from '../components/readings/ReadingForm';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import { api } from '../lib/api';
import { MAX_PER_DAY, SLOTS, slotLabel } from '../lib/slots';
import { formatDate, formatLong, todayIso } from '../lib/dates';
import { MESSAGES } from '../lib/validation';

function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function ReadingsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const today = todayIso();
  const [date, setDate] = useState(today);
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editor, setEditor] = useState(null); // { mode: 'add'|'edit', initial, id? }
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const editorRef = useRef(null);
  const cancelDelete = useCallback(() => setPendingDelete(null), []);

  const load = useCallback(async (forDate) => {
    setLoadError('');
    try {
      const { data } = await api.get(`/readings?date=${forDate}`);
      setReadings(data);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    load(date);
  }, [date, load]);

  // bring the form into view when it opens
  useEffect(() => {
    if (editor) editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [editor]);

  const bySlot = Object.fromEntries(readings.map((r) => [r.slot, r]));
  const firstEmptySlot = SLOTS.find((s) => !bySlot[s.key])?.key;
  const dayFull = readings.length >= MAX_PER_DAY;

  function changeDate(next) {
    setDate(next);
    setEditor(null);
  }

  const openAdd = (slot) => setEditor({ mode: 'add', initial: { date, slot: slot ?? firstEmptySlot ?? SLOTS[0].key } });
  const openEdit = (reading) => setEditor({ mode: 'edit', id: reading.id, initial: reading });

  async function handleSave(values) {
    const isEdit = editor.mode === 'edit';
    const res = isEdit ? await api.put(`/readings/${editor.id}`, values) : await api.post('/readings', values);
    const saved = res.reading;
    setEditor(null);
    toast.success(`${saved.slotLabel} reading ${isEdit ? 'updated' : 'saved'} for ${formatDate(saved.date)}.`);
    if (saved.date !== date) setDate(saved.date); // show the day the reading now belongs to
    else await load(date);
  }

  async function confirmDelete() {
    setDeleting(true);
    try {
      await api.del(`/readings/${pendingDelete.id}`);
      if (editor?.id === pendingDelete.id) setEditor(null);
      toast.success(`${pendingDelete.slotLabel} reading deleted.`);
      setPendingDelete(null);
      await load(date);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  }

  const firstName = user?.name?.split(' ')[0];

  return (
    <div className="page">
      <PageHeader title="Readings" subtitle={`${greeting()}, ${firstName}. Add and manage your daily blood glucose readings.`}>
        <DateNavigator value={date} onChange={changeDate} max={today} showToday today={today} />
      </PageHeader>

      {loadError && (
        <p className="alert" role="alert">
          <CircleAlert size={16} /> {loadError}
        </p>
      )}

      {loading ? (
        <div className="readings-skeleton" aria-busy="true" aria-label="Loading readings">
          <div className="skeleton" style={{ height: 112 }} />
          <div className="reading-grid">
            {SLOTS.map((s) => (
              <div key={s.key} className="skeleton" style={{ height: 168 }} />
            ))}
          </div>
        </div>
      ) : (
        <>
          <ProgressCard readings={readings} dateLabel={formatLong(date)} />

          <div className="section-head">
            <h2 className="section-title">Readings for {formatDate(date)}</h2>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openAdd()}
              disabled={dayFull}
              aria-describedby={dayFull ? 'day-full-note' : undefined}
            >
              <Plus size={17} /> Add Reading
            </button>
          </div>
          {dayFull && (
            <p className="day-full-note" id="day-full-note" role="status">
              <Info size={16} aria-hidden="true" />
              <span>
                <strong>{MESSAGES.maxPerDay}</strong> Edit or delete a reading to change this day.
              </span>
            </p>
          )}

          <div className="reading-grid">
            {SLOTS.map((slot) => (
              <ReadingCard
                key={slot.key}
                slot={slot}
                reading={bySlot[slot.key]}
                active={editor?.mode === 'edit' ? editor.id === bySlot[slot.key]?.id : editor?.initial.slot === slot.key}
                onAdd={openAdd}
                onEdit={openEdit}
                onDelete={setPendingDelete}
              />
            ))}
          </div>
        </>
      )}

      {editor && (
        <section className="card form-card" ref={editorRef} aria-labelledby="reading-form-title">
          <div className="form-card-head">
            <div>
              <h2 className="card-title" id="reading-form-title">
                {editor.mode === 'edit' ? `Update ${slotLabel(editor.initial.slot)} reading` : 'Add a reading'}
              </h2>
              <p className="card-subtitle">Whole numbers from 40 to 600 mg/dL. One reading per time slot per day.</p>
            </div>
            <button type="button" className="icon-btn" onClick={() => setEditor(null)} aria-label="Close form">
              <X size={18} />
            </button>
          </div>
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

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete this reading?"
        confirmLabel="Delete reading"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      >
        {pendingDelete && (
          <p>
            The <strong>{pendingDelete.slotLabel}</strong> reading of <strong>{pendingDelete.value} mg/dL</strong> on{' '}
            {formatDate(pendingDelete.date)} will be removed. This cannot be undone.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
}
