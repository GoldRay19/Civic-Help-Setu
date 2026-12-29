// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import { HubErrorBoundary } from './Workspace.jsx';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('industrial safety integration', () => {
  it('loads the navigator through the existing Learn route', async () => {
    render(<MemoryRouter initialEntries={['/learn/industrial-hazard-incident-reporting']}>
      <Routes><Route path="/learn/*" element={<LearnRoutes />} /></Routes>
    </MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Industrial Hazard Incident Reporting and Public Safety Information Hub' })).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByLabelText(/upload/i)).toBeNull();
  });

  it('provides a safe fallback if the workspace fails', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken() { throw new Error('Unavailable'); }
    render(<HubErrorBoundary><Broken /></HubErrorBoundary>);
    expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
    expect(screen.getByRole('link', { name: '112' }).getAttribute('href')).toBe('tel:112');
  });
});
