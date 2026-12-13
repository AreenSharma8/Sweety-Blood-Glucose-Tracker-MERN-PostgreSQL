import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import DatePicker from './DatePicker';
import { todayIso } from '../../lib/dates';

const open = async () => userEvent.click(screen.getByRole('button', { name: /choose date/i }));

describe('DatePicker', () => {
  test('disables days after max and keeps earlier days selectable', async () => {
    render(<DatePicker value="2026-10-15" max="2026-10-15" onChange={() => {}} />);
    await open();

    const grid = screen.getByRole('grid', { name: 'October 2026' });
    expect(within(grid).getByRole('gridcell', { name: 'Friday, 16 October 2026' })).toBeDisabled();
    expect(within(grid).getByRole('gridcell', { name: 'Wednesday, 14 October 2026' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
  });

  test('picking a day and pressing Select reports it and closes the popover', async () => {
    const onChange = vi.fn();
    render(<DatePicker value="2026-10-15" max="2026-10-31" onChange={onChange} />);
    await open();

    await userEvent.click(screen.getByRole('gridcell', { name: 'Thursday, 8 October 2026' }));
    expect(onChange).not.toHaveBeenCalled(); // only highlighted so far
    await userEvent.click(screen.getByRole('button', { name: 'Select' }));

    expect(onChange).toHaveBeenCalledWith('2026-10-08');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('navigates months and supports the keyboard', async () => {
    const onChange = vi.fn();
    render(<DatePicker value="2026-10-15" max="2026-12-31" onChange={onChange} />);
    await open();

    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('grid', { name: 'September 2026' })).toBeInTheDocument();

    // back to October; ArrowLeft from the 15th then Enter picks the 14th
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    screen.getByRole('gridcell', { name: 'Thursday, 15 October 2026' }).focus();
    await userEvent.keyboard('{ArrowLeft}{Enter}');
    expect(onChange).toHaveBeenCalledWith('2026-10-14');
  });

  test('Today selects today; Clear (when clearable) selects nothing; Escape closes', async () => {
    const onChange = vi.fn();
    render(<DatePicker value="2026-10-15" onChange={onChange} clearable />);

    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(onChange).toHaveBeenLastCalledWith(todayIso());

    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenLastCalledWith(null);

    await open();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
