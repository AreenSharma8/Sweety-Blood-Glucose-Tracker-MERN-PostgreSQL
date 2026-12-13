import { Droplet } from 'lucide-react';

/** Friendly placeholder for a section with no data. */
export default function EmptyState({ title, children, action, icon: Icon = Droplet, compact = false }) {
  return (
    <div className={`empty-state${compact ? ' compact' : ''}`}>
      <span className="empty-icon" aria-hidden="true">
        <Icon size={compact ? 20 : 26} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
