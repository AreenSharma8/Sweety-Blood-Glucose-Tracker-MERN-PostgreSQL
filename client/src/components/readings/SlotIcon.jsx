import { Coffee, Moon, Sun, UtensilsCrossed } from 'lucide-react';
import { slotByKey } from '../../lib/slots';

const ICONS = { FASTING: Sun, AFTER_BREAKFAST: Coffee, AFTER_LUNCH: UtensilsCrossed, AFTER_DINNER: Moon };

/** Coloured icon bubble for a time slot. */
export default function SlotIcon({ slot, size = 'md' }) {
  const Icon = ICONS[slot];
  return (
    <span className={`slot-icon slot-icon-${size} tone-${slotByKey(slot)?.tone}`} aria-hidden="true">
      <Icon size={size === 'sm' ? 14 : 20} />
    </span>
  );
}
