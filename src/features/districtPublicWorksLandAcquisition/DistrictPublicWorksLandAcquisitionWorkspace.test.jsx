// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { setCurrentActor } from '../../services/accessControl.js';
import DistrictPublicWorksLandAcquisitionWorkspace from './DistrictPublicWorksLandAcquisitionWorkspace.jsx';
import { clearWorkspaceState } from './storage.js';

afterEach(() => {
  cleanup();
  setCurrentActor(null);
  clearWorkspaceState();
});

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <DistrictPublicWorksLandAcquisitionWorkspace {...props} />
    </MemoryRouter>,
  );
}

describe('DistrictPublicWorksLandAcquisitionWorkspace UI (#5619)', () => {
  it('supports keyboard tab navigation and renders stage-to-official-rule mapping', () => {
    renderWorkspace();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByText(/No compensation amount is calculated as legally due/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Multiple districts visible/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /Stage Navigator & Authorities/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Searchable Timeline & Chronology/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('adds a private user chronology observation with automatic PII redaction without touching official records', () => {
    renderWorkspace({ initialTab: 'timeline', initialJurisdiction: 'IN/MH/NASHIK' });
    fireEvent.change(screen.getByLabelText(/Short factual title/i), {
      target: { value: 'Received copy at SLAO desk' },
    });
    fireEvent.change(screen.getByLabelText(/Short parcel alias/i), {
      target: { value: 'P-01' },
    });
    fireEvent.change(screen.getByLabelText(/Factual note/i), {
      target: { value: 'Owner: Ravi Kumar phone 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Personal Observation/i }));

    expect(screen.getAllByText(/Sensitive patterns redacted automatically/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Received copy at SLAO desk')).toBeTruthy();
    expect(screen.getAllByText(/User-Maintained Observation \(Unverified\)/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/9876543210/)).toBeNull();
  });

  it('runs dry-run source ingestion validation and version comparison in Compare tab', () => {
    renderWorkspace({ initialTab: 'compare' });
    expect(screen.getByText(/Side-by-Side Document & Version Comparison/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Compare Pune L.A.18 Conflict A vs B/i }));
    expect(screen.getAllByText(/2026-12-10/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/2026-12-14/).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Run Dry-Run Validation/i }));
    expect(screen.getByText(/Ingestion Report/i)).toBeTruthy();
    expect(screen.getByText(/\[DUPLICATE\]/i)).toBeTruthy();
    expect(screen.getByText(/\[REJECTED\]/i)).toBeTruthy();
  });

  it('gates evidence bundle downloads behind consent and privacy audit', () => {
    renderWorkspace({ initialTab: 'bundle', initialJurisdiction: 'IN/MH/NASHIK' });
    const jsonBtn = screen.getByRole('button', { name: /Export JSON Bundle/i });
    expect(jsonBtn.disabled).toBe(true);
    expect(screen.getAllByText(/Privacy audit clean/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('checkbox', { name: /I have inspected this preview/i }));
    expect(jsonBtn.disabled).toBe(false);
    fireEvent.click(jsonBtn);
    expect(
      screen.getAllByText(/Prepared JSON evidence bundle download|Preview ready in JSON format/i).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('hides editorial approval controls from guests and enables audited decisions for admins', async () => {
    renderWorkspace({ initialTab: 'editorial' });
    expect(screen.getByText(/Session Role: guest/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Approve as Reviewed/i })).toBeNull();

    await act(async () => {
      setCurrentActor({ id: 'admin-1', role: 'admin' });
      await Promise.resolve();
    });
    expect(screen.getByText(/Session Role: admin/i)).toBeTruthy();
    const approveButtons = screen.getAllByRole('button', { name: /Approve as Reviewed/i });
    fireEvent.click(approveButtons[0]);
    expect(screen.getByText(/Editorial Audit Trail \(1 events\)/i)).toBeTruthy();
  });
});
