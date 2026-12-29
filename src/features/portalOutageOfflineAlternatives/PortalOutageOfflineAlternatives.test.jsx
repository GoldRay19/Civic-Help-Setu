// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PortalOutageOfflineAlternatives from './PortalOutageOfflineAlternatives.jsx';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function renderPage(props = {}) {
  return render(
    <MemoryRouter>
      <PortalOutageOfflineAlternatives
        customStorage={createMemoryStorage()}
        referenceDate="2026-12-29"
        {...props}
      />
    </MemoryRouter>
  );
}

describe('PortalOutageOfflineAlternatives UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders independent safeguard banners, no-live-status notice, and supports language switching', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: /Government Service Portal Outage & Offline Application Alternatives/i })).toBeTruthy();
    expect(screen.getByText(/No live portal monitoring or government affiliation/i)).toBeTruthy();
    expect(screen.getByText(/Independent Reference — No Live Status Claimed/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1, name: /सरकारी सेवा पोर्टल आउटेज और ऑफ़लाइन आवेदन विकल्प निर्देशिका/i })).toBeTruthy();
  });

  it('supports keyboard tab navigation across all 6 workflow tabs', () => {
    renderPage();
    const routeTab = screen.getByRole('tab', { name: /Find Alternatives/i });
    routeTab.focus();
    fireEvent.keyDown(routeTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Verified Directory/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Verified Directory/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /Glossary/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Glossary/i }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: /Find Alternatives/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('renders loading and error states cleanly and recovers on retry', () => {
    const { unmount } = renderPage({ initialLoading: true });
    expect(screen.getByText(/Loading verified directory/i)).toBeTruthy();
    unmount();

    renderPage({ initialError: 'Simulated storage failure' });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Simulated storage failure/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /Find Alternatives/i })).toBeTruthy();
  });

  it('filters directory records, shows empty state, and resets filters', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /Verified Directory/i }));
    const search = screen.getByLabelText(/Search portal, authority, or state/i);
    fireEvent.change(search, { target: { value: 'zzzz-no-such-portal' } });
    expect(screen.getByText(/No matching alternative channels found/i)).toBeTruthy();

    const emptyPanel = screen.getByText(/No matching alternative channels found/i).closest('[role="status"]');
    fireEvent.click(within(emptyPanel).getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/Official source/i).length).toBeGreaterThan(0);
  });

  it('saves redacted personal checklist notes and follow-up entries', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /Checklist & Notes/i }));
    const firstCheckbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(firstCheckbox);
    expect(screen.getByText(/Required items ready:/i).textContent).toContain('1 of 3');

    fireEvent.change(screen.getByLabelText(/Add a non-sensitive outage or counter-visit note/i), {
      target: { value: 'Portal failed; mobile 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local note/i }));
    expect(screen.getAllByText(/1 sensitive pattern\(s\) redacted/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('9876543210')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Follow-Up Steps/i }));
    fireEvent.change(screen.getByLabelText(/Service or portal name/i), { target: { value: 'Local RTO' } });
    fireEvent.click(screen.getByRole('button', { name: /Add follow-up record/i }));
    expect(screen.getByText('Local RTO')).toBeTruthy();
  });

  it('restricts admin publishing to authorized admins and lets admins publish validated records', () => {
    const { unmount } = renderPage({ actorOverride: { role: 'citizen', username: 'viewer' } });
    fireEvent.click(screen.getByRole('tab', { name: /Admin Maintenance/i }));
    expect(screen.getByText(/Administrator role required/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Description \(do not include personal data\)/i), {
      target: { value: 'This entry expired and needs a new verification date.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate correction draft/i }));
    expect(screen.getByLabelText(/Generated sanitized correction draft/i).textContent).toContain('#7308');
    unmount();

    renderPage({ actorOverride: { role: 'admin', username: 'maintainer' } });
    fireEvent.click(screen.getByRole('tab', { name: /Admin Maintenance/i }));

    fireEvent.change(screen.getByLabelText(/Service name/i), { target: { value: 'Odisha e-District' } });
    fireEvent.change(screen.getByLabelText(/Entry title/i), { target: { value: 'Mo Seba Kendra Assisted Desk' } });
    fireEvent.change(screen.getByLabelText(/Jurisdiction label/i), { target: { value: 'Odisha' } });
    fireEvent.change(screen.getByLabelText(/Issuing authority/i), { target: { value: 'Govt of Odisha' } });
    fireEvent.change(screen.getByLabelText(/Official source URL/i), { target: { value: 'https://edistrict.odisha.gov.in/' } });
    fireEvent.change(screen.getByLabelText(/^Expiry date$/i), { target: { value: '2027-03-31' } });
    fireEvent.change(screen.getByLabelText(/Plain-language explanation/i), { target: { value: 'Assisted fallback centre.' } });

    fireEvent.click(screen.getByRole('button', { name: /Publish record/i }));
    expect(screen.getByText(/Published "alt-/i)).toBeTruthy();
  });
});
