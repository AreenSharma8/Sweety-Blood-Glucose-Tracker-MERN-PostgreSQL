import { ArrowDown, ArrowUp, Droplet, TrendingUp } from 'lucide-react';

function StatCard({ icon: Icon, label, value, unit, note, tone }) {
  return (
    <div className={`card stat-card tone-${tone}`}>
      <span className="stat-icon" aria-hidden="true">
        <Icon size={20} />
      </span>
      <div className="stat-text">
        <span className="stat-label">{label}</span>
        <span className="stat-value">
          {value}
          {unit && <small>{unit}</small>}
        </span>
        {note && <span className="stat-note">{note}</span>}
      </div>
    </div>
  );
}

/** Highest / lowest / average / count for a report. */
export default function StatCards({ stats, possible }) {
  return (
    <div className="stat-grid">
      <StatCard icon={ArrowUp} tone="high" label="Highest" value={stats.highest} unit="mg/dL" />
      <StatCard icon={ArrowDown} tone="low" label="Lowest" value={stats.lowest} unit="mg/dL" />
      <StatCard icon={TrendingUp} tone="avg" label="Average" value={stats.average.toFixed(1)} unit="mg/dL" />
      <StatCard
        icon={Droplet}
        tone="count"
        label="Readings"
        value={possible ? `${stats.count} / ${possible}` : stats.count}
        note={possible ? undefined : 'recorded in this period'}
      />
    </div>
  );
}
