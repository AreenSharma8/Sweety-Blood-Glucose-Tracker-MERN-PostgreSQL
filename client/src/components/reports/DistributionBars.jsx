// One-hue ramp, light -> dark, so the order of the value bands reads in the colour.
// Lightest step is 2.3:1 on white (checked with the dataviz palette validator).
const RAMP = ['#ee8fb0', '#e0608d', '#b81f55', '#8f123d'];

/**
 * How readings spread across neutral value bands. Bands are plain numeric ranges,
 * not clinical categories.
 */
export default function DistributionBars({ bands, total }) {
  return (
    <ul className="dist-list">
      {bands.map((b, i) => {
        const pct = total ? Math.round((b.count / total) * 100) : 0;
        return (
          <li key={b.key} className="dist-row">
            <span className="dist-label">
              <span className="dist-swatch" style={{ background: RAMP[i] }} aria-hidden="true" />
              {b.label} <span className="muted">mg/dL</span>
            </span>
            <span className="dist-figure">
              <strong>{b.count}</strong> <span className="muted">({pct}%)</span>
            </span>
            <span className="dist-track" aria-hidden="true">
              <span className="dist-fill" style={{ width: `${pct}%`, background: RAMP[i] }} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
