import { fireEvent, render, screen } from '@testing-library/react';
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

  test('filters by name or email and sorts the list', async () => {
    const patient = (id, name, average, loggedPercent, lastReadingDate) => ({
      id,
      name,
      email: `${name.split(' ')[0].toLowerCase()}@example.com`,
      lastReadingDate,
      recent: { days: 30, readings: 10, average, loggedPercent, change: null },
    });
    api.get.mockResolvedValue({
      data: [
        patient('p-1', 'Meera Nair', 118.6, 60, '2026-12-13'),
        patient('p-2', 'Aarav Sharma', 178, 90, '2026-12-06'),
        patient('p-3', 'Zoya Khan', null, 0, null),
      ],
    });
    renderPage();
    const names = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);

    expect(await screen.findByText('3 patients')).toBeInTheDocument();
    expect(names()).toEqual(['Aarav Sharma', 'Meera Nair', 'Zoya Khan']);

    fireEvent.change(screen.getByLabelText('Sort patients'), { target: { value: 'average' } });
    expect(names()).toEqual(['Aarav Sharma', 'Meera Nair', 'Zoya Khan']); // no data goes last

    fireEvent.change(screen.getByLabelText('Sort patients'), { target: { value: 'lastReading' } });
    expect(names()).toEqual(['Zoya Khan', 'Aarav Sharma', 'Meera Nair']);

    fireEvent.change(screen.getByLabelText('Search patients'), { target: { value: 'meera@' } });
    expect(names()).toEqual(['Meera Nair']);
    expect(screen.getByText('1 of 3 patients')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search patients'), { target: { value: 'nobody' } });
    expect(screen.getByText('No matching patients')).toBeInTheDocument();
  });

  test('shows a friendly empty state when no patients are assigned', async () => {
    api.get.mockResolvedValue({ data: [] });
    renderPage();
    expect(await screen.findByText('No patients assigned yet')).toBeInTheDocument();
  });
});
