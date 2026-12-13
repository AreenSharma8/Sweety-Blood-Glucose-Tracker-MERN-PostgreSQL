import { formatDate } from '../../lib/dates';

/** Accessible table view of the per-day breakdown behind a trend chart. */
export default function DayTable({ days }) {
  return (
    <details className="data-details">
      <summary>View data as a table</summary>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Readings</th>
              <th scope="col">Average</th>
              <th scope="col">Lowest</th>
              <th scope="col">Highest</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <th scope="row">{formatDate(d.date)}</th>
                <td>{d.count}</td>
                <td>{d.average.toFixed(1)}</td>
                <td>{d.lowest}</td>
                <td>{d.highest}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
