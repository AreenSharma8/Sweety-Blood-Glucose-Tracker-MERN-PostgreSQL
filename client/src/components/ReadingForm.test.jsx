import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import ReadingForm from './ReadingForm';
import { ApiError } from '../lib/api';

const initial = { date: '2026-10-15', slot: 'AFTER_LUNCH' };

describe('ReadingForm', () => {
  test('submitting with an empty value shows "Please enter a glucose value." and does not call the API', async () => {
    const onSubmit = vi.fn();
    render(<ReadingForm initial={initial} onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button', { name: 'Add reading' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(screen.getByLabelText('Glucose (mg/dl)')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('shows the server duplicate-slot error next to the slot field', async () => {
    const message = 'You already have an After lunch reading for this date.';
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(400, { slot: message }));
    render(<ReadingForm initial={initial} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Glucose (mg/dl)'), '145');
    await userEvent.click(screen.getByRole('button', { name: 'Add reading' }));

    expect(onSubmit).toHaveBeenCalledWith({ date: '2026-10-15', slot: 'AFTER_LUNCH', value: '145' });
    const error = (await screen.findByText(message)).closest('p');
    expect(error).toHaveAttribute('id', 'reading-slot-error');
    expect(screen.getByLabelText('Time slot')).toHaveAttribute('aria-describedby', 'reading-slot-error');
  });

  test('a server range error is shown under the value field', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError(400, { value: 'Value must be between 40 and 600 mg/dl.' }));
    render(<ReadingForm initial={initial} onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Glucose (mg/dl)'), '900');
    await userEvent.click(screen.getByRole('button', { name: 'Add reading' }));

    expect((await screen.findByText('Value must be between 40 and 600 mg/dl.')).closest('p')).toHaveAttribute(
      'id',
      'reading-value-error',
    );
  });
});
