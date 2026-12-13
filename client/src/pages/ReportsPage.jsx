import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleAlert, RotateCw } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import DateNavigator from '../components/date/DateNavigator';
import ReportTabs from '../components/reports/ReportTabs';
import StatCards from '../components/reports/StatCards';
import TrendChart from '../components/reports/TrendChart';
import DistributionBars from '../components/reports/DistributionBars';
import ReadingHistory from '../components/reports/ReadingHistory';
import InsightsList from '../components/reports/InsightsList';
import DayTable from '../components/reports/DayTable';
import EmptyState from '../components/ui/EmptyState';
import { api } from '../lib/api';
import { SLOTS } from '../lib/slots';
import { periodByKey } from '../lib/reportPeriods';
import {
  eachDay,
  formatDate,
  formatDayMonth,
  formatLong,
  formatMonthYear,
  formatRange,
  formatTime,
  formatWeekday,
  parseIso,
  todayIso,
} from '../lib/dates';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ---------- chart data (all from the API response; nothing synthesised) ---------- */

function dailySeries(report) {
  const bySlot = Object.fromEntries(report.readings.map((r) => [r.slot, r]));
  return SLOTS.map((s) => ({ x: s.label, y: bySlot[s.key]?.value ?? null, reading: bySlot[s.key] }));
}

function daySeries(report) {
  const byDate = Object.fromEntries(report.days.map((d) => [d.date, d]));
  return eachDay(report.range.from, report.range.to).map((date) => ({
    x: date,
    y: byDate[date]?.average ?? null,
    day: byDate[date],
    date,
  }));
}

/** 1, 5, 10, 15, 20, 25 and the last day; drops a tick that would crowd the last one. */
function monthTicks(series) {
  const last = series[series.length - 1].x;
  const lastDay = parseIso(last).d;
  const regular = series
    .map(({ x }) => x)
    .filter((x) => [1, 5, 10, 15, 20, 25].includes(parseIso(x).d) && (x === last || lastDay - parseIso(x).d > 2));
  return regular.includes(last) ? regular : [...regular, last];
}

const dailyTooltip = ({ reading }) => (
  <>
    <strong>{reading.slotLabel}</strong>
    <span className="tt-value">{reading.value} mg/dL</span>
    <span className="tt-meta">Logged {formatTime(reading.createdAt)}</span>
  </>
);

const dayTooltip = ({ date, day }) => (
  <>
    <strong>{formatLong(date)}</strong>
    <span className="tt-value">Average {day.average.toFixed(1)} mg/dL</span>
    <span className="tt-meta">
      {plural(day.count, 'reading')} · range {day.lowest}–{day.highest}
    </span>
  </>
);

/* ---------- page ---------- */

/** The signed-in patient's own reports. */
export default function ReportsPage() {
  return <ReportsView />;
}

/**
 * Report dashboard used by patients (their own data) and doctors (an assigned
 * patient's data, read-only). `endpoint` is the API prefix the report type is
 * appended to; `emptyAction` is shown in empty states (null to hide it).
 */
export function ReportsView({
  endpoint = '/reports',
  title = 'Reports',
  subtitle = 'Analyse your glucose trends and patterns.',
  eyebrow,
  emptyAction = (
    <Link to="/" className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }}>
      Go to Readings
    </Link>
  ),
  emptyHint = 'will appear here once readings are recorded.',
}) {
  const today = todayIso();
  const [tab, setTab] = useState('daily');
  const [date, setDate] = useState(today);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const cache = useRef(new Map()); // `${endpoint}|${tab}|${date}` -> report, for instant tab switching
  const latest = useRef(''); // ignore responses for a period the user has already left

  const load = useCallback(async (type, forDate) => {
    const key = `${endpoint}|${type}|${forDate}`;
    latest.current = key;
    if (cache.current.has(key)) {
      setReport(cache.current.get(key));
      setError('');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const data = await api.get(`${endpoint}/${type}?date=${forDate}`);
      cache.current.set(key, data);
      if (latest.current === key) setReport(data);
    } catch (err) {
      if (latest.current === key) setError(err.message);
    } finally {
      if (latest.current === key) setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    load(tab, date);
  }, [tab, date, load]);

  const period = periodByKey(tab);
  const shown = report && report.type === tab ? report : null;

  return (
    <div className="page">
      <PageHeader title={title} subtitle={subtitle} eyebrow={eyebrow}>
        <DateNavigator
          value={date}
          onChange={setDate}
          max={today}
          label={period.triggerLabel(date)}
          step={period.step}
          periodName={period.periodName}
          showToday
          today={today}
        />
      </PageHeader>

      <div className="report-toolbar">
        <ReportTabs value={tab} onChange={setTab} />
        {shown && (
          <p className="report-range">
            <strong>{tab === 'monthly' ? formatMonthYear(shown.range.from) : formatRange(shown.range)}</strong>
            <span className="muted"> · {period.describe()}</span>
          </p>
        )}
      </div>

      {error && (
        <div className="alert" role="alert">
          <CircleAlert size={16} />
          <span style={{ flex: 1 }}>Could not load the report: {error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => load(tab, date)}>
            <RotateCw size={14} /> Retry
          </button>
        </div>
      )}

      <div id="report-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} aria-busy={loading}>
        {!shown && loading && <ReportSkeleton />}
        {shown && (
          <div className={`report-body${loading ? ' is-refreshing' : ''}`}>
            {shown.stats ? (
              <ReportContent report={shown} tab={tab} />
            ) : (
              <div className="card">
                <EmptyState
                  title={period.empty}
                  action={emptyAction}
                >
                  The report for {tab === 'monthly' ? formatMonthYear(shown.range.from) : formatRange(shown.range)}{' '}
                  {emptyHint}
                </EmptyState>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ReportContent({ report, tab }) {
  if (tab === 'daily') {
    return (
      <>
        <StatCards stats={report.stats} possible={4} />
        <div className="report-grid">
          <section className="card chart-card">
            <h2 className="card-title">Daily trend</h2>
            <p className="card-subtitle">Each reading across the four time slots</p>
            <TrendChart
              data={dailySeries(report)}
              showAllTicks
              wrapTicks
              renderTooltip={dailyTooltip}
              ariaLabel={`Line chart of ${report.stats.count} readings on ${formatDate(report.range.from)}`}
            />
          </section>
          <section className="card">
            <h2 className="card-title">Readings for {formatDate(report.range.from)}</h2>
            <p className="card-subtitle">{plural(report.stats.count, 'reading')} recorded</p>
            <ReadingHistory readings={report.readings} />
          </section>
        </div>
      </>
    );
  }

  const series = daySeries(report);
  const isWeek = tab === 'weekly';
  const chart = (
    <section className="card chart-card">
      <h2 className="card-title">
        {isWeek ? 'Weekly average trend' : tab === 'monthly' ? 'Monthly trend' : 'Month-to-date trend'}
      </h2>
      <p className="card-subtitle">Average glucose per day; days without readings are skipped</p>
      <TrendChart
        data={series}
        xTicks={isWeek ? undefined : monthTicks(series)}
        xTickFormatter={(d) => (isWeek ? `${formatWeekday(d)} ${parseIso(d).d}` : formatDayMonth(d))}
        renderTooltip={dayTooltip}
        ariaLabel={`Line chart of daily average glucose from ${formatRange(report.range)}`}
      />
      <DayTable days={report.days} />
    </section>
  );

  const averageLabel = isWeek ? 'Weekly average' : tab === 'monthly' ? 'Monthly average' : 'Month-to-date average';
  const summaryTitle = isWeek ? 'Weekly summary' : tab === 'monthly' ? 'Monthly insights' : 'Month-to-date summary';

  if (tab === 'monthly') {
    return (
      <>
        <StatCards stats={report.stats} />
        <div className="report-grid">
          {chart}
          <section className="card">
            <h2 className="card-title">Reading distribution</h2>
            <p className="card-subtitle">How {plural(report.stats.count, 'reading')} spread across value ranges</p>
            <DistributionBars bands={report.distribution} total={report.stats.count} />
          </section>
        </div>
        <section className="card">
          <h2 className="card-title">{summaryTitle}</h2>
          <InsightsList report={report} averageLabel={averageLabel} layout="tiles" />
        </section>
      </>
    );
  }

  return (
    <>
      <StatCards stats={report.stats} possible={isWeek ? 28 : undefined} />
      <div className="report-grid">
        {chart}
        <section className="card">
          <h2 className="card-title">{summaryTitle}</h2>
          <InsightsList report={report} averageLabel={averageLabel} />
        </section>
      </div>
    </>
  );
}

function ReportSkeleton() {
  return (
    <div className="report-body" aria-label="Loading report">
      <div className="stat-grid">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton" style={{ height: 96 }} />
        ))}
      </div>
      <div className="report-grid">
        <div className="skeleton" style={{ height: 340 }} />
        <div className="skeleton" style={{ height: 340 }} />
      </div>
    </div>
  );
}
