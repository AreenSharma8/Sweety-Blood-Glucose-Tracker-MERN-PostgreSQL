import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const LINE = '#d93670';
const AXIS = '#a3a5b0';
const GRID = '#efedf2';

/** y-axis domain padded around the data on a 'nice' step (10/20/25/50/100), inside 40-600. */
function axisFor(values) {
  const min = values.length ? Math.min(...values) : 80;
  const max = values.length ? Math.max(...values) : 180;
  const step = [10, 20, 25, 50, 100].find((s) => (max - min + 40) / s <= 6) ?? 100;
  const lo = Math.max(0, Math.floor((min - 15) / step) * step);
  const hi = Math.ceil((max + 15) / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  return { domain: [lo, hi], ticks };
}

function ChartTooltip({ active, payload, renderTooltip }) {
  if (!active || !payload?.length || payload[0].value == null) return null;
  return <div className="chart-tooltip">{renderTooltip(payload[0].payload)}</div>;
}

/**
 * Single-series glucose trend (line + soft area). `data` rows carry `x` (category)
 * and `y` (mg/dL or null for "no reading"). Nulls leave the line continuous
 * between recorded points but draw no marker.
 */
export default function TrendChart({
  data,
  height = 260,
  xTickFormatter,
  xTicks,
  showAllTicks = false,
  wrapTicks = false,
  renderTooltip,
  ariaLabel,
}) {
  const gradientId = useId().replace(/:/g, '');
  const values = data.map((d) => d.y).filter((v) => v != null);
  const yAxis = axisFor(values);

  return (
    <div className="chart" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 12, right: 24, bottom: 4, left: -8 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={LINE} stopOpacity={0.22} />
              <stop offset="100%" stopColor={LINE} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="x"
            ticks={xTicks}
            tickFormatter={xTickFormatter}
            tick={{ fill: AXIS, fontSize: 12, ...(wrapTicks ? { width: 72 } : {}) }}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            interval={xTicks || showAllTicks ? 0 : 'preserveStartEnd'}
            height={wrapTicks ? 44 : 30}
            padding={wrapTicks ? { left: 36, right: 36 } : { left: 4, right: 4 }}
            tickMargin={8}
          />
          <YAxis
            domain={yAxis.domain}
            ticks={yAxis.ticks}
            allowDecimals={false}
            tick={{ fill: AXIS, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={52}
            label={{ value: 'mg/dL', angle: -90, position: 'insideLeft', offset: 18, fill: AXIS, fontSize: 11 }}
          />
          <Tooltip
            cursor={{ stroke: AXIS, strokeDasharray: '4 4' }}
            content={<ChartTooltip renderTooltip={renderTooltip} />}
          />
          <Area
            type="monotone"
            dataKey="y"
            stroke={LINE}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            connectNulls
            dot={{ r: 4, fill: '#fff', stroke: LINE, strokeWidth: 2 }}
            activeDot={{ r: 6, fill: LINE, stroke: '#fff', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
