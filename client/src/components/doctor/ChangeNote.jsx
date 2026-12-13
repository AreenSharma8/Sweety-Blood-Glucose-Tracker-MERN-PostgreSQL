import { Minus, TrendingDown, TrendingUp } from 'lucide-react';

/**
 * Neutral description of how the average moved against the previous period.
 * No good/bad colouring: whether a change is desirable is a clinical judgement.
 */
export default function ChangeNote({ change, days }) {
  if (change == null) return <span className="change-note">No readings in the previous {days} days</span>;
  const Icon = change > 0 ? TrendingUp : change < 0 ? TrendingDown : Minus;
  const text = change === 0 ? 'No change' : `${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(1)} mg/dL`;
  return (
    <span className="change-note">
      <Icon size={14} aria-hidden="true" />
      {text} vs previous {days} days
    </span>
  );
}
