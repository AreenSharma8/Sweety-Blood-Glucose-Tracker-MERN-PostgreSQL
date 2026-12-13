import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import ReadingForm from './ReadingForm';
import { ApiError } from '../../lib/api';

const initial = { date: '2026-10-15', slot: 'AFTER_LUNCH' };
const renderForm = (props = {}) =>
  render(<ReadingForm initial={initial} maxDate="2026-12-13" onSubmit={vi.fn()} {...props} />);

const errorFor = (text) => screen.getByText(text).closest('p');

describe('ReadingForm', () => {
  test('submitting with an empty value shows "Please enter a glucose value." and does not call the API', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });

    await userEvent.click(screen.getByRole('button', { name: 'Save Reading' }));

    expect(errorFor('Please enter a glucose value.')).toHaveAttribute('id', 'reading-value-error');
    expect(screen.getByLabelText('Glucose value')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('shows the server duplicate-slot error next to the slot field', async () => {
    const message = 'You already have an After lunch reading for this date.';
    const onSubmit = vi.fn().mockRejectedValue(new ApiError(400, { slot: message }));
    renderForm({ onSubmit });

    await userEvent.type(screen.getByLabelText('Glucose value'), '145');
    await userEvent.click(screen.getByRole('button', { name: 'Save Reading' }));

    expect(onSubmit).toHaveBeenCalledWith({ date: '2026-10-15', slot: 'AFTER_LUNCH', value: '145' });
    expect((await screen.findByText(message)).closest('p')).toHaveAttribute('id', 'reading-slot-error');
    expect(screen.getByLabelText('Time slot')).toHaveAttribute('aria-describedby', 'reading-slot-error');
  });

  test.each(['39', '601', '120.5', 'abc'])('value %s shows the range message without calling the API', async (value) => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });

    await userEvent.type(screen.getByLabelText('Glucose value'), value);
    await userEvent.click(screen.getByRole('button', { name: 'Save Reading' }));

    expect(errorFor('Value must be between 40 and 600 mg/dl.')).toHaveAttribute('id', 'reading-value-error');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('Clear empties the value and errors; edit mode offers Update and Cancel', async () => {
    const onCancel = vi.fn();
    const { unmount } = renderForm();
    await userEvent.type(screen.getByLabelText('Glucose value'), '9');
    await userEvent.click(screen.getByRole('button', { name: 'Save Reading' }));
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByLabelText('Glucose value')).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    unmount();

    renderForm({ mode: 'edit', initial: { ...initial, value: 132 }, onCancel });
    expect(screen.getByLabelText('Glucose value')).toHaveValue('132');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Update Reading' })).toBeInTheDocument();
  });
});
