// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import ChildCareInstitutionPortal from './ChildCareInstitutionPortal.jsx';
import { clearLocalReferences } from './storage.js';

const REF_DATE = '2026-12-28';

describe('ChildCareInstitutionPortal UI (#6462)', () => {
  beforeEach(() => {
    clearLocalReferences();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, emergency strip, non-submission notice, and separate disclosure stages', () => {
    render(<ChildCareInstitutionPortal referenceDate={REF_DATE} />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Childline 1098/i)).toBeTruthy();
    expect(screen.getByText(/does not submit applications/i)).toBeTruthy();
    expect(screen.getByText(/Section 74/i)).toBeTruthy();
    expect(screen.getByText(/Stale source \(>180 days\)/i)).toBeTruthy();
    expect(screen.getAllByText(/Source unavailable/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Conflicting official disclosures flagged/i)).toBeTruthy();
  });

  it('filters records, handles empty state, resets filters, and expands inspection details', () => {
    render(<ChildCareInstitutionPortal referenceDate={REF_DATE} />);

    const searchInput = screen.getByLabelText(/Search code, district, or type/i);
    fireEvent.change(searchInput, { target: { value: 'Pune' } });
    expect(screen.getByText(/Pune-01/i)).toBeTruthy();
    expect(screen.queryByText(/Bengaluru-01/i)).toBeNull();

    const expandButton = screen.getByRole('button', { name: /View inspection & action details/i });
    fireEvent.click(expandButton);
    expect(screen.getByText(/Refill overdue on two corridor fire extinguishers/i)).toBeTruthy();

    fireEvent.change(searchInput, { target: { value: 'nonexistent-query-999' } });
    expect(screen.getByText(/No records match the current filters/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));
    expect(screen.getByText(/Showing/i).textContent).toContain('6');
  });

  it('supports keyboard tab switching and displays state/district authority variations', () => {
    render(<ChildCareInstitutionPortal referenceDate={REF_DATE} />);

    const dirTab = screen.getByRole('tab', { name: /Public CCI Directory/i });
    dirTab.focus();
    fireEvent.keyDown(dirTab, { key: 'ArrowRight' });

    const authorityTab = screen.getByRole('tab', { name: /Authority, Steps & Documents/i });
    expect(authorityTab.getAttribute('aria-selected')).toBe('true');

    const stateSelect = screen.getByLabelText(/State \/ UT/i);
    fireEvent.change(stateSelect, { target: { value: 'UP' } });
    expect(screen.getByText(/Source currently unavailable/i)).toBeTruthy();
    expect(screen.getByText(/District Probation Officer/i)).toBeTruthy();

    const scenarioSelect = screen.getByLabelText(/What do you need to do\?/i);
    fireEvent.change(scenarioSelect, { target: { value: 'register_or_renew' } });
    expect(screen.getByText(/Form 27 application with NGO-DARPAN ID/i)).toBeTruthy();
  });

  it('validates masked references, auto-redacts PII in notes, saves locally, and allows deletion', () => {
    render(<ChildCareInstitutionPortal referenceDate={REF_DATE} />);

    fireEvent.click(screen.getByRole('tab', { name: /Safe Reporting Route/i }));

    // Trigger validation error with unsafe input
    fireEvent.change(screen.getByLabelText(/Masked reference ID/i), {
      target: { value: '9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save masked reference locally/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/sensitive personal details|long digit/i);

    // Save valid masked reference with note containing sensitive text
    fireEvent.change(screen.getByLabelText(/Masked reference ID/i), {
      target: { value: 'ref-mh-2026-xx12' },
    });
    fireEvent.change(screen.getByLabelText(/Non-identifying note/i), {
      target: { value: 'Child: Secret Name, called 1098 from phone 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save masked reference locally/i }));

    expect(screen.getByText(/automatically masked/i)).toBeTruthy();
    expect(screen.getByText('REF-MH-2026-XX12')).toBeTruthy();
    expect(screen.queryByText(/Secret Name/i)).toBeNull();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    const removeBtn = screen.getByRole('button', { name: /Remove local reference REF-MH-2026-XX12/i });
    fireEvent.click(removeBtn);
    expect(screen.getByText(/No local masked references saved on this device/i)).toBeTruthy();
  });

  it('shows dataError banner cleanly when feed is unavailable and renders official sources table', () => {
    render(<ChildCareInstitutionPortal referenceDate={REF_DATE} dataError="Simulated upstream timeout." />);
    expect(screen.getByRole('alert').textContent).toContain('Simulated upstream timeout.');

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources & Limits/i }));
    const table = screen.getByRole('table');
    expect(within(table).getByText(/Mission Vatsalya/i)).toBeTruthy();
    expect(within(table).getByText(/NCPCR eBaalNidan/i)).toBeTruthy();
  });
});
