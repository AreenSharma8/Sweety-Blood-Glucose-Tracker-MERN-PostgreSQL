import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import ReadingsPage from './ReadingsPage';
import { api } from '../lib/api';
import { todayIso } from '../lib/dates';

vi.mock('../lib/api', () => ({ api: { get: vi.fn() } }));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: { name: 'Demo Patient', role: 'PATIENT' } }) }));

const reading = (slot, slotLabel, value) => ({
  id: slot,
  date: todayIso(),
  slot,
  slotLabel,
  value,
  createdAt: new Date().toISOString(),
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <ReadingsPage />
    </MemoryRouter>,
  );

describe('ReadingsPage', () => {
  test('a full day shows the brief\'s "You can add only 4 readings per day." and disables adding', async () => {
    api.get.mockResolvedValue({
      data: [
        reading('FASTING', 'Morning (fasting)', 100),
        reading('AFTER_BREAKFAST', 'After breakfast', 150),
        reading('AFTER_LUNCH', 'After lunch', 130),
        reading('AFTER_DINNER', 'After dinner', 121),
      ],
    });
    renderPage();

    expect(await screen.findByText('You can add only 4 readings per day.')).toBeInTheDocument();
    const add = screen.getByRole('button', { name: /add reading/i });
    expect(add).toBeDisabled();
    expect(add).toHaveAttribute('aria-describedby', 'day-full-note');
  });

  test('a day with free slots allows adding and shows no limit message', async () => {
    api.get.mockResolvedValue({ data: [reading('FASTING', 'Morning (fasting)', 100)] });
    renderPage();

    expect(await screen.findByRole('button', { name: /^add reading$/i })).toBeEnabled();
    expect(screen.queryByText('You can add only 4 readings per day.')).not.toBeInTheDocument();
  });
});
