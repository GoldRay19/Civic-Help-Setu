// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import FisheriesLandingCentreDirectory from './FisheriesLandingCentreDirectory.jsx';
import { STORAGE_KEY } from './storage.js';

beforeEach(() => {
  window.localStorage.removeItem(STORAGE_KEY);
});

afterEach(() => {
  cleanup();
  window.localStorage.removeItem(STORAGE_KEY);
});

describe('FisheriesLandingCentreDirectory integration', () => {
  it('completes the primary discovery, separation, issue routing, and steward correction journey', () => {
    render(<FisheriesLandingCentreDirectory />);

    // Single semantic heading and independent facility status (closed ice plant != closed centre)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Centre active \(ice plant unavailable\)/i)).toBeTruthy();

    // Private vendor listings hidden until explicitly toggled and clearly labeled separate
    expect(screen.queryByText(/Harbour Road Private Ice Supplier/i)).toBeNull();
    fireEvent.click(screen.getByLabelText(/Show private vendor listings/i));
    expect(screen.getByText(/Harbour Road Private Ice Supplier/i)).toBeTruthy();
    expect(screen.getAllByText(/Not government verified/i).length).toBeGreaterThanOrEqual(1);

    // Multilingual label switch (Hindi)
    fireEvent.change(screen.getByLabelText(/Labels language/i), { target: { value: 'hi' } });
    expect(screen.getAllByText(/बर्फ संयंत्र/i).length).toBeGreaterThanOrEqual(1);

    // Switch back to English and open issue report tab via click
    fireEvent.change(screen.getByLabelText(/Labels language/i), { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('tab', { name: /Report Issue/i }));

    // Sanitation routes to local body; PII gets auto-redacted
    fireEvent.change(screen.getByLabelText(/Issue type/i), {
      target: { value: 'sanitation_failure' },
    });
    expect(screen.getByText(/Local coastal panchayat/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Issue description/i), {
      target: { value: 'Drain overflow near worker toilets, call 9876543210 for gate access.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Prepare routed report draft/i }));
    expect(screen.getByText(/Draft saved locally & routed/i)).toBeTruthy();
    expect(screen.getByText(/\[redacted-phone\]/i)).toBeTruthy();

    // Steward verification enforces role & mandatory reason, then records edit history
    fireEvent.click(screen.getByRole('tab', { name: /Steward Verify & History/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save steward verification/i }));
    expect(
      screen
        .getAllByRole('alert')
        .some((el) => /Update rejected/i.test(el.textContent) && /Only authorized data stewards/i.test(el.textContent))
    ).toBe(true);

    fireEvent.change(screen.getByLabelText(/Role \(demo access control\)/i), {
      target: { value: 'data_steward' },
    });
    fireEvent.change(screen.getByLabelText(/New verified status/i), {
      target: { value: 'open' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save steward verification/i }));
    expect(
      screen.getAllByRole('alert').some((el) => /at least 8 characters\) is required/i.test(el.textContent))
    ).toBe(true);

    fireEvent.change(screen.getByLabelText(/Reason for correction/i), {
      target: { value: 'Compressor replaced and verified via district bulletin.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save steward verification/i }));
    expect(screen.getByText(/Verification saved/i)).toBeTruthy();
    expect(screen.getByText(/Compressor replaced and verified/i)).toBeTruthy();
  });

  it('handles error, unavailable source, empty, and loading states with recovery guidance', () => {
    render(<FisheriesLandingCentreDirectory initialSourceMode="error" />);
    expect(screen.getByText(/Unable to retrieve landing-centre status feed/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry with last verified snapshot/i }));
    expect(screen.getByText(/Ernakulam Coastal Landing Centre/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Data state/i), { target: { value: 'unavailable' } });
    expect(screen.getByText(/Official source portal temporarily unavailable/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Data state/i), { target: { value: 'loading' } });
    expect(screen.getByText(/Loading fisheries landing-centre records/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Data state/i), { target: { value: 'empty' } });
    expect(screen.getByText(/No landing centres match the current view/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Ernakulam Coastal Landing Centre/i)).toBeTruthy();
  });

  it('displays stale, conflicting, and superseded records transparently and supports keyboard tabs', () => {
    render(<FisheriesLandingCentreDirectory />);

    // Stale + conflicting alerts visible for Ramanathapuram sample
    expect(screen.getByText(/Conflicting status detected/i)).toBeTruthy();
    expect(
      screen.getAllByText(/Withheld — not backed by verified official data/i).length
    ).toBeGreaterThanOrEqual(1);

    // Superseded record hidden by default, shown when toggled
    expect(screen.queryByText(/Ganjam Coastal Landing Centre \(Illustrative — Superseded\)/i)).toBeNull();
    fireEvent.click(screen.getByLabelText(/Include superseded records/i));
    expect(screen.getByText(/Ganjam Coastal Landing Centre \(Illustrative — Superseded\)/i)).toBeTruthy();

    // Keyboard tab navigation (ArrowRight moves to Report Issue, End moves to Low-Bandwidth & Print Sheet)
    const dirTab = screen.getByRole('tab', { name: /Facility Directory/i });
    fireEvent.keyDown(dirTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Report Issue/i }).getAttribute('aria-selected')).toBe('true');

    const reportTab = screen.getByRole('tab', { name: /Report Issue/i });
    fireEvent.keyDown(reportTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /Low-Bandwidth & Print Sheet/i }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByLabelText(/Plain-text landing centre information sheet/i).textContent).toContain(
      'Ernakulam Coastal Landing Centre'
    );
  });
});
