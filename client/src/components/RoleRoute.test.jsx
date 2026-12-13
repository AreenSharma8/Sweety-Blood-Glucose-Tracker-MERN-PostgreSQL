import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, test, vi } from 'vitest';
import { RoleRoute } from './ProtectedRoute';

let mockUser;
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: mockUser, loading: false }) }));

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<RoleRoute role="PATIENT" />}>
          <Route path="/" element={<p>Patient readings</p>} />
          <Route path="/reports" element={<p>Patient reports</p>} />
        </Route>
        <Route element={<RoleRoute role="DOCTOR" />}>
          <Route path="/patients" element={<p>Doctor patients</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

describe('RoleRoute', () => {
  test('a doctor opening a patient page is sent to their patient list', () => {
    mockUser = { role: 'DOCTOR' };
    renderAt('/reports');
    expect(screen.getByText('Doctor patients')).toBeInTheDocument();
  });

  test('a patient opening the doctor area is sent to their readings', () => {
    mockUser = { role: 'PATIENT' };
    renderAt('/patients');
    expect(screen.getByText('Patient readings')).toBeInTheDocument();
  });
});
