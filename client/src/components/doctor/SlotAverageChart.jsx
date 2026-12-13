import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const BAR = '#d93670';
const AXIS = '#a3a5b0';
const GRID = '#efedf2';

function SlotTooltip({ active, payload }) {
  if (!active || !payload?.length || payload[0].value == null) return null;
  const { slotLabel, stats } = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <strong>{slotLabel}</strong>
      <span className="tt-value">Average {stats.average.toFixed(1)} mg/dL</span>
      <span className="tt-meta">
        {stats.count} reading{stats.count === 1 ? '' : 's'} · range {stats.lowest}–{stats.highest}
      </span>
    </div>
  );
}

/** One bar per time slot: the slot's average for the period (single series, one colour). */
export default function SlotAverageChart({ bySlot }) {
  const data = bySlot.map((s) => ({ ...s, x: s.slotLabel, y: s.stats?.average ?? null }));
  const max = Math.max(...data.map((d) => d.y ?? 0));
  const top = Math.max(200, Math.ceil((max + 20) / 50) * 50);
  const ticks = Array.from({ length: top / 50 + 1 }, (_, i) => i * 50);
  return (
    <div className="chart" role="img" aria-label="Bar chart of average glucose by time slot">
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 22, right: 8, bottom: 4, left: -8 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="x"
            interval={0}
            tick={{ fill: AXIS, fontSize: 12, width: 80 }}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            height={44}
          />
          <YAxis
            domain={[0, top]}
            ticks={ticks}
            tick={{ fill: AXIS, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={52}
            label={{ value: 'mg/dL', angle: -90, position: 'insideLeft', offset: 18, fill: AXIS, fontSize: 11 }}
          />
          <Tooltip cursor={{ fill: 'rgba(217, 54, 112, 0.06)' }} content={<SlotTooltip />} />
          <Bar dataKey="y" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={56} isAnimationActive={false}>
            <LabelList dataKey="y" position="top" fill="#20202b" fontSize={12} fontWeight={600} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
