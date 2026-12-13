import { ArrowDown, ArrowUp, CalendarCheck, Droplet, TrendingUp } from 'lucide-react';
import { formatDate } from '../../lib/dates';

const reading = (r) =>
  r ? (
    <>
      {formatDate(r.date)}
      <span className="insight-sub">
        {r.value} mg/dL · {r.slotLabel}
      </span>
    </>
  ) : (
    '—'
  );

/** Summary rows for weekly / month-to-date / monthly reports. */
export default function InsightsList({ report, averageLabel, layout = "list" }) {
  const { insights, stats } = report;
  const rows = [
    { icon: ArrowUp, label: 'Highest reading day', value: reading(insights.highestReading) },
    { icon: ArrowDown, label: 'Lowest reading day', value: reading(insights.lowestReading) },
    { icon: TrendingUp, label: averageLabel, value: `${stats.average.toFixed(1)} mg/dL` },
    { icon: Droplet, label: 'Total readings', value: stats.count },
    {
      icon: CalendarCheck,
      label: 'Days with readings',
      value: `${insights.daysWithReadings} of ${insights.daysInRange}`,
    },
  ];
  return (
    <dl className={`insights insights-${layout}`}>
      {rows.map(({ icon: Icon, label, value }) => (
        <div key={label} className="insight-row">
          <dt>
            <Icon size={16} aria-hidden="true" />
            {label}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
