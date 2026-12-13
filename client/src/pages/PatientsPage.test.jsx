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
  test('lists assigned patients with activity and a link to their reports', async () => {
    api.get.mockResolvedValue({
      data: [{ id: 'p-1', name: 'Asha Patient', email: 'asha@example.com', totalReadings: 12, lastReadingDate: '2026-12-12' }],
    });
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Asha Patient' })).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('12 Dec 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view reports/i })).toHaveAttribute('href', '/patients/p-1');
    expect(api.get).toHaveBeenCalledWith('/doctor/patients');
  });

  test('shows a friendly empty state when no patients are assigned', async () => {
    api.get.mockResolvedValue({ data: [] });
    renderPage();
    expect(await screen.findByText('No patients assigned yet')).toBeInTheDocument();
  });
});
