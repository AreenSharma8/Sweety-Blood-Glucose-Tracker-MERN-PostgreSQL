import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import PatientOverviewPage from './PatientOverviewPage';
import { api } from '../../lib/api';

vi.mock('../../lib/api', () => ({ api: { get: vi.fn() } }));
// Recharts needs real layout; the chart itself is covered by the browser check.
vi.mock('../../components/doctor/SlotAverageChart', () => ({ default: () => <div>slot chart</div> }));
vi.mock('../../components/reports/TrendChart', () => ({ default: () => <div>trend chart</div> }));

const patient = { id: 'p-1', name: 'Ananya Iyer' };
const slot = (slot, slotLabel, count, average, missed) => ({
  slot,
  slotLabel,
  expected: 30,
  missed,
  stats: count ? { count, average, lowest: average - 20, highest: average + 30 } : null,
});
const summary = (days) => ({
  days,
  range: { from: '2026-11-14', to: '2026-12-13' },
  previousRange: { from: '2026-10-15', to: '2026-11-13' },
  stats: { count: 90, highest: 220, lowest: 80, average: 146.2 },
  previousStats: { average: 140 },
  change: 6.2,
  bySlot: [
    slot('FASTING', 'Morning (fasting)', 27, 106.5, 3),
    slot('AFTER_BREAKFAST', 'After breakfast', 22, 158, 8),
    slot('AFTER_LUNCH', 'After lunch', 21, 167.3, 9),
    slot('AFTER_DINNER', 'After dinner', 0, 0, 30),
  ],
  consistency: { recorded: 90, expected: 120, percent: 75, daysWithReadings: 29, completeDays: 18, daysInRange: 30 },
  daily: [{ date: '2026-12-12', count: 3, average: 150, lowest: 120, highest: 180 }],
});

function renderOverview() {
  return render(
    <MemoryRouter>
      <Routes>
        <Route element={<Outlet context={{ patient }} />}>
          <Route path="/" element={<PatientOverviewPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('PatientOverviewPage', () => {
  test('shows period stats, the change vs the previous period, per-slot rows and logging consistency', async () => {
    api.get.mockImplementation((url) => Promise.resolve(summary(Number(url.match(/days=(\d+)/)[1]))));
    renderOverview();

    expect(await screen.findByText('146.2')).toBeInTheDocument();
    expect(screen.getByText('+6.2 mg/dL vs previous 30 days')).toBeInTheDocument();
    expect(screen.getByText('90 / 120')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();

    const table = screen.getByRole('table');
    const fasting = within(table).getByRole('row', { name: /morning \(fasting\)/i });
    expect(fasting).toHaveTextContent('27 / 30');
    expect(fasting).toHaveTextContent('106.5');
    expect(within(table).getByRole('row', { name: /after dinner/i })).toHaveTextContent('—');

    await userEvent.click(screen.getByRole('tab', { name: 'Last 7 days' }));
    expect(api.get).toHaveBeenLastCalledWith('/doctor/patients/p-1/summary?days=7');
    expect(await screen.findByText('+6.2 mg/dL vs previous 7 days')).toBeInTheDocument();
  });
});
