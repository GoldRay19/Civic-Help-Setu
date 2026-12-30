// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { setCurrentActor } from '../../services/accessControl.js';
import PublicHealthFacilityContinuityNavigator from './PublicHealthFacilityContinuityNavigator.jsx';

beforeEach(() => {
  window.localStorage.clear();
  setCurrentActor(null);
});

afterEach(() => {
  cleanup();
  setCurrentActor(null);
});

describe('PublicHealthFacilityContinuityNavigator UI', () => {
  it('renders emergency disclaimer, search controls, stale/incomplete badges, and alternatives', () => {
    render(
      <MemoryRouter>
        <PublicHealthFacilityContinuityNavigator />
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert').textContent).toContain('No Diagnosis or Treatment Advice');
    expect(screen.getByRole('heading', { name: /Aundh District Public Hospital/i })).toBeTruthy();
    expect(screen.getAllByText(/Stale \(>48h\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByPlaceholderText(/Search facility, service, or locality/i), {
      target: { value: 'Edappally' },
    });
    expect(screen.getByRole('heading', { name: /Edappally Primary Health Centre/i })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Aundh District Public Hospital/i })).toBeNull();
  });

  it('supports multilingual switching and low-bandwidth toggle', () => {
    render(
      <MemoryRouter>
        <PublicHealthFacilityContinuityNavigator />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByRole('combobox', { name: /Language/i }), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'सार्वजनिक स्वास्थ्य केंद्र सेवा निरंतरता',
    );

    const lowBwBtn = screen.getByRole('button', { name: /कम-बैंडविड्थ मोड: बंद/i });
    fireEvent.click(lowBwBtn);
    expect(lowBwBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('blocks unauthorized publishing in the reviewer tab and redacts sensitive info in gap logs', () => {
    render(
      <MemoryRouter>
        <PublicHealthFacilityContinuityNavigator />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('tab', { name: /Reviewer Workflow/i }));
    fireEvent.click(screen.getByRole('button', { name: /Publish verified status/i }));
    expect(screen.getByRole('status').textContent).toMatch(/authorised reviewer/i);

    fireEvent.click(screen.getByRole('tab', { name: /Referrals & Gaps/i }));
    fireEvent.change(screen.getByPlaceholderText(/Diagnostic counter hours not posted/i), {
      target: { value: 'Call 9876543210; lab counter timing missing' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Log information gap/i }));
    expect(screen.getByRole('status').textContent).toMatch(/redacted/i);
    expect(screen.queryByText(/9876543210/)).toBeNull();
  });

  it('shows printable facility contact and service checklist', () => {
    render(
      <MemoryRouter>
        <PublicHealthFacilityContinuityNavigator />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('tab', { name: /Printable Checklist/i }));
    expect(screen.getByTestId('printable-checklist').textContent).toContain(
      'PUBLIC HEALTH FACILITY SERVICE-CONTINUITY CHECKLIST',
    );
  });
});
