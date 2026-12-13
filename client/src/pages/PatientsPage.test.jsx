import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import PatientsPage from './PatientsPage';
import { api } from '../lib/api';

vi.mock('../lib/api', () => ({ api: { get: vi.fn() } }));

const renderPage = () =>
  render(
    <MemoryRouter>
      <PatientsPage />
    </MemoryRouter>,
  );

describe('PatientsPage', () => {
  test('lists assigned patients with 30-day metrics and a link to their page', async () => {
    api.get.mockResolvedValue({
      data: [
        {
          id: 'p-1',
          name: 'Ananya Iyer',
          email: 'ananya@example.com',
          totalReadings: 120,
          lastReadingDate: '2026-12-12',
          recent: { days: 30, readings: 96, average: 142.4, loggedPercent: 80, change: -3.5 },
        },
      ],
    });
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Ananya Iyer' })).toBeInTheDocument();
    expect(screen.getByText('142.4 mg/dL')).toBeInTheDocument();
    expect(screen.getByText(/80%/)).toBeInTheDocument();
    expect(screen.getByText(/−3\.5 mg\/dL vs previous 30 days/)).toBeInTheDocument();
    expect(screen.getByText('12 Dec 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view patient/i })).toHaveAttribute('href', '/patients/p-1');
    expect(api.get).toHaveBeenCalledWith('/doctor/patients');
  });

  test('shows a friendly empty state when no patients are assigned', async () => {
    api.get.mockResolvedValue({ data: [] });
    renderPage();
    expect(await screen.findByText('No patients assigned yet')).toBeInTheDocument();
  });
});
