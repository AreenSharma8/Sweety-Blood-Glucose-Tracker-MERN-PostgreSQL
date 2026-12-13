import SlotIcon from '../readings/SlotIcon';
import { formatDate, formatTime } from '../../lib/dates';

/** List of individual readings with slot, date, logged time and value. */
export default function ReadingHistory({ readings }) {
  return (
    <ul className="history-list">
      {readings.map((r) => (
        <li key={r.id}>
          <SlotIcon slot={r.slot} size="sm" />
          <span className="history-main">
            <span className="history-slot">{r.slotLabel}</span>
            <span className="history-meta">
              {formatDate(r.date)} · logged {formatTime(r.createdAt)}
            </span>
          </span>
          <span className="history-value">
            {r.value} <small>mg/dL</small>
          </span>
        </li>
      ))}
    </ul>
  );
}
