// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import StreetLightingFailureWardSlaMonitor from './StreetLightingFailureWardSlaMonitor.jsx';
import { clearWorkspaceState } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearWorkspaceState();
});

afterEach(() => {
  cleanup();
});

describe('StreetLightingFailureWardSlaMonitor UI', () => {
  it('renders single h1, non-impersonation notice, emergency guidance, and 4-tier routing with point-of-use provenance', () => {
    render(<StreetLightingFailureWardSlaMonitor initialStateCode="DL" />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Not a government service or live complaint portal/i)).toBeTruthy();
    expect(screen.getByText(/Immediate electrical hazard/i)).toBeTruthy();
    expect(screen.getByText(/4-Tier Authority & SLA Responsibility Map/i)).toBeTruthy();
    expect(screen.getAllByText(/Conflicting Guidance Flagged/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Rule version:/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThanOrEqual(4);
  });

  it('supports keyboard navigation across tabs and toggles Hindi UI chrome', () => {
    render(<StreetLightingFailureWardSlaMonitor />);
    const tab1 = screen.getByRole('tab', { name: /1\. Guided Routing/i });
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Failure Map/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /2\. Failure Map/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /5\. Tracker/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /5\. Tracker/i }), { key: 'Home' });
    expect(tab1.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('स्ट्रीट लाइटिंग');
  });

  it('handles loading, error/retry, and offline states transparently', () => {
    const { unmount } = render(<StreetLightingFailureWardSlaMonitor simulateLoading />);
    expect(screen.getByText(/Loading street lighting jurisdiction guide/i)).toBeTruthy();
    unmount();

    const { unmount: unmountErr } = render(
      <StreetLightingFailureWardSlaMonitor simulateLoadError />,
    );
    expect(screen.getByText(/Unable to display the guide right now/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading guide/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    unmountErr();

    render(<StreetLightingFailureWardSlaMonitor simulateOffline />);
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();
  });

  it('validates and stores non-personal failure-map observations with redaction and empty reset', () => {
    render(<StreetLightingFailureWardSlaMonitor initialTab="map" />);
    expect(screen.getByText(/Synthetic demo data vs\. local observations/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Add Local Pole Observation/i }));
    expect(screen.getByRole('alert').textContent).toContain('public ward label');

    fireEvent.change(screen.getByLabelText(/Public Ward \/ Zone Label/i), {
      target: { value: 'Ward 19' },
    });
    fireEvent.change(screen.getByLabelText(/Pole Stencil \/ Feeder Pillar ID/i), {
      target: { value: 'ST-19Z' },
    });
    fireEvent.change(screen.getByLabelText(/Short Non-Personal Note/i), {
      target: { value: 'Call 9876543210 near 19.0760, 72.8777' },
    });
    fireEvent.change(screen.getByLabelText(/Official Docket ID/i), {
      target: { value: 'ULB-2026-8841' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Local Pole Observation/i }));

    expect(
      screen.getByText(/Sensitive details automatically redacted before saving locally/i),
    ).toBeTruthy();
    expect(screen.getByText('ST-19Z')).toBeTruthy();
    expect(screen.getByText(/Ref: \*\*\*\*8841/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search Pole \/ Landmark/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByText(/No observations match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset Map Filters/i }));
    expect(screen.getByText('ST-19Z')).toBeTruthy();
  });

  it('shows official source freshness details, exports safely, and builds local correction drafts', () => {
    render(<StreetLightingFailureWardSlaMonitor initialTab="sources" initialStateCode="DL" />);
    expect(screen.getByText(/Conflicting Guidance Flagged/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable \(Use Offline Fallback\)/i)).toBeTruthy();
    expect(screen.getByText(/Stale \(>180 days\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /5\. Tracker/i }));
    fireEvent.click(screen.getByRole('button', { name: /Preview Sanitized JSON/i }));
    expect(screen.getByLabelText(/Sanitized JSON export preview/i).textContent).toContain(
      '"transmitted": false',
    );

    fireEvent.change(screen.getByLabelText(/Correction Details/i), {
      target: { value: 'Updated Delhi PWD link verified on official portal.' },
    });
    fireEvent.change(screen.getByLabelText(/Suggested Official Replacement URL/i), {
      target: { value: 'https://mcdonline.nic.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Build Local Correction Draft/i }));
    expect(screen.getByLabelText(/Local source correction report draft/i).textContent).toContain(
      '"isLocalDraftOnly": true',
    );
  });
});
