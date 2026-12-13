import { Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import SlotIcon from './SlotIcon';
import { formatDayMonth, formatTime, todayIso } from '../../lib/dates';

/** When the reading was logged; includes the day if it was logged on a different date. */
function loggedAt(reading) {
  const created = new Date(reading.createdAt);
  const createdDay = todayIso(created);
  const time = formatTime(reading.createdAt);
  return createdDay === reading.date ? time : `${formatDayMonth(createdDay)}, ${time}`;
}

/** One time-slot card: value + logged time + edit/delete, or an empty "add" state. */
export default function ReadingCard({ slot, reading, onAdd, onEdit, onDelete, active }) {
  return (
    <article className={`reading-card tone-${slot.tone}${reading ? '' : ' is-empty'}${active ? ' is-active' : ''}`}>
      <header className="reading-card-head">
        <SlotIcon slot={slot.key} />
        <h3>{slot.label}</h3>
      </header>

      {reading ? (
        <>
          <p className="reading-value">
            {reading.value}
            <span>mg/dL</span>
          </p>
          <footer className="reading-card-foot">
            <span className="reading-time" title="Time the reading was logged">
              <Clock size={13} aria-hidden="true" />
              {loggedAt(reading)}
            </span>
            <span className="reading-actions">
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                onClick={() => onEdit(reading)}
                aria-label={`Edit ${slot.label} reading`}
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-sm danger"
                onClick={() => onDelete(reading)}
                aria-label={`Delete ${slot.label} reading`}
              >
                <Trash2 size={15} />
              </button>
            </span>
          </footer>
        </>
      ) : (
        <>
          <p className="reading-empty">No reading yet</p>
          <footer className="reading-card-foot">
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => onAdd(slot.key)}
              aria-label={`Add ${slot.label} reading`}
            >
              <Plus size={15} /> Add
            </button>
          </footer>
        </>
      )}
    </article>
  );
}
