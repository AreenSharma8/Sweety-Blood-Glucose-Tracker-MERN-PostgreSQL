import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import Sidebar from './Sidebar';

vi.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({ user: { name: 'Demo Patient', email: 'demo@sweety.test' }, logout: vi.fn() }),
}));

const renderSidebar = () =>
  render(
    <MemoryRouter initialEntries={['/reports']}>
      <Sidebar />
    </MemoryRouter>,
  );

describe('Sidebar mobile drawer', () => {
  test('the menu button comes before the brand in the top bar (left side, where the drawer opens)', () => {
    renderSidebar();
    const bar = screen.getByRole('banner');
    const [first] = bar.children;
    expect(first).toBe(within(bar).getByRole('button', { name: 'Open menu' }));
    expect(bar.lastElementChild).toHaveTextContent('Sweety');
  });

  test('opening moves focus to the close button and locks scrolling; Escape closes and restores focus', async () => {
    renderSidebar();
    const menu = screen.getByRole('button', { name: 'Open menu' });

    await userEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById('app-sidebar')).toHaveClass('is-open');
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveFocus();
    expect(document.body.style.overflow).toBe('hidden');

    await userEvent.keyboard('{Escape}');
    expect(document.getElementById('app-sidebar')).not.toHaveClass('is-open');
    expect(menu).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  test('the close button inside the drawer closes it', async () => {
    renderSidebar();
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close menu' }));
    expect(document.getElementById('app-sidebar')).not.toHaveClass('is-open');
  });
});
