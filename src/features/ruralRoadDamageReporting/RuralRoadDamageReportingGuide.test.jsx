// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RuralRoadDamageReportingGuide from './RuralRoadDamageReportingGuide.jsx';
import { clearWorkspaceState } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <RuralRoadDamageReportingGuide referenceDate="2026-12-30" {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  clearWorkspaceState();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('RuralRoadDamageReportingGuide UI (#7863)', () => {
  it('supports authority routing, emergency 112 warning, and keyboard tab navigation', () => {
    renderGuide();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Rural Road Damage Reporting & Maintenance Follow-Up',
    );
    expect(screen.getByText(/Not a government portal or filing service/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Road type \/ signboard/i), {
      target: { value: 'village_panchayat_road' },
    });
    expect(
      screen.getByText(/Gram Panchayat Office \(Panchayat Secretary \/ Sarpanch\)/i),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Safety urgency/i), {
      target: { value: 'immediate_hazard' },
    });
    expect(screen.getByRole('alert').textContent).toContain('112');

    // Keyboard navigation on WAI-ARIA tablist
    const authorityTab = screen.getByRole('tab', { name: 'Authority & Steps' });
    const evidenceTab = screen.getByRole('tab', { name: 'Location & Photo Evidence' });
    const sourcesTab = screen.getByRole('tab', { name: 'Official Sources' });

    authorityTab.focus();
    fireEvent.keyDown(authorityTab, { key: 'ArrowRight' });
    expect(evidenceTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(evidenceTab);

    fireEvent.keyDown(evidenceTab, { key: 'End' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(sourcesTab);

    fireEvent.keyDown(sourcesTab, { key: 'Home' });
    expect(authorityTab.getAttribute('aria-selected')).toBe('true');
  });

  it('guides location fallback, coordinate privacy checks, and evidence checklist progress', () => {
    renderGuide({ initialTab: 'evidence' });

    const latInput = screen.getByLabelText(/Latitude \(optional\)/i);
    const lonInput = screen.getByLabelText(/Longitude \(optional\)/i);

    fireEvent.change(latInput, { target: { value: '19.75123' } });
    fireEvent.change(lonInput, { target: { value: '75.71388' } });
    expect(screen.getByText(/19\.75, 75\.71/)).toBeTruthy();
    expect(screen.getByText(/does NOT store exact GPS/i)).toBeTruthy();

    fireEvent.change(latInput, { target: { value: '120' } });
    expect(screen.getByRole('alert').textContent).toMatch(/decimal degrees/i);

    fireEvent.click(screen.getByLabelText(/GPS or mobile signal is unavailable/i));
    expect(screen.queryByLabelText(/Latitude \(optional\)/i)).toBeNull();
    expect(screen.getByText(/GPS marked unavailable/i)).toBeTruthy();

    const firstCheck = screen.getByLabelText(/Confirmed no immediate life-safety danger/i);
    fireEvent.click(firstCheck);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('11');

    fireEvent.click(screen.getByRole('button', { name: 'Clear checklist ticks' }));
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  });

  it('covers validation, PII redaction, duplicate-report actions, status updates, and clipboard fallback', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });

    renderGuide({ initialTab: 'tracker' });

    // Empty form validation
    fireEvent.click(screen.getByRole('button', { name: /Check duplicates & save draft locally/i }));
    const errorAlert = screen.getByRole('alert');
    expect(errorAlert.textContent).toMatch(/Enter the district name/i);

    // Fill first draft including PII and future date check
    fireEvent.change(screen.getByLabelText(/District \*/i), { target: { value: 'Satara' } });
    fireEvent.change(screen.getByLabelText(/Village \/ Gram Panchayat \*/i), { target: { value: 'Wai GP' } });
    fireEvent.change(screen.getByLabelText(/Affected road stretch \*/i), {
      target: { value: 'Market culvert to primary school approach' },
    });
    fireEvent.change(screen.getByLabelText(/Date damage observed \*/i), {
      target: { value: '2027-01-10' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Check duplicates & save draft locally/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/cannot be after the reference date/i);

    // Fix date, add sensitive text & unmasked ref ID
    fireEvent.change(screen.getByLabelText(/Date damage observed \*/i), {
      target: { value: '2026-12-25' },
    });
    fireEvent.change(screen.getByLabelText(/Optional complaint ID/i), {
      target: { value: 'MS/2026/9876' },
    });
    fireEvent.change(screen.getByLabelText(/Plain-language damage & impact summary/i), {
      target: { value: 'Deep potholes; call 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Check duplicates & save draft locally/i }));

    expect(screen.getByText('1 local record(s)')).toBeTruthy();
    expect(screen.getByText('****-9876')).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.getByText(/\[REDACTED PHONE\]/)).toBeTruthy();

    // Submit matching duplicate and choose Attach as follow-up update
    fireEvent.change(screen.getByLabelText(/District \*/i), { target: { value: 'Satara' } });
    fireEvent.change(screen.getByLabelText(/Village \/ Gram Panchayat \*/i), { target: { value: 'Wai GP' } });
    fireEvent.change(screen.getByLabelText(/Affected road stretch \*/i), {
      target: { value: 'Primary school approach near market culvert' },
    });
    fireEvent.change(screen.getByLabelText(/Date damage observed \*/i), {
      target: { value: '2026-12-29' },
    });
    fireEvent.change(screen.getByLabelText(/Plain-language damage & impact summary/i), {
      target: { value: 'Still unrepaired after rain' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Check duplicates & save draft locally/i }));

    const dupAlert = screen.getByRole('alert');
    expect(dupAlert.textContent).toMatch(/Possible duplicate report detected/i);
    fireEvent.click(
      within(dupAlert).getByRole('button', { name: /Attach as follow-up update/i }),
    );
    expect(screen.getByText('1 local record(s)')).toBeTruthy();
    expect(screen.getByText(/Follow-up history \(2\)/i)).toBeTruthy();

    // Copy draft fallback when clipboard rejects
    fireEvent.click(screen.getByRole('button', { name: 'Copy draft text' }));
    expect(await screen.findByText(/Clipboard access was blocked/i)).toBeTruthy();

    // Submit another duplicate and save separately
    fireEvent.change(screen.getByLabelText(/District \*/i), { target: { value: 'Satara' } });
    fireEvent.change(screen.getByLabelText(/Village \/ Gram Panchayat \*/i), { target: { value: 'Wai GP' } });
    fireEvent.change(screen.getByLabelText(/Affected road stretch \*/i), {
      target: { value: 'Market culvert to primary school approach' },
    });
    fireEvent.change(screen.getByLabelText(/Date damage observed \*/i), {
      target: { value: '2026-12-30' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Check duplicates & save draft locally/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save as separate report anyway/i }));
    expect(screen.getByText('2 local record(s)')).toBeTruthy();

    // Clear all local data
    fireEvent.click(screen.getByRole('button', { name: 'Clear all local data' }));
    expect(screen.getByText(/No complaint drafts saved yet/i)).toBeTruthy();

    // Load clearly labeled synthetic example
    fireEvent.click(screen.getByRole('button', { name: /Load synthetic example/i }));
    expect(screen.getByText('SYNTHETIC EXAMPLE')).toBeTruthy();
  });

  it('filters official sources and shows source URL, last-verified date, and empty state', () => {
    renderGuide({ initialTab: 'sources' });

    expect(screen.getByRole('link', { name: 'https://pmgsy.nic.in/' })).toBeTruthy();
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Search sources/i), { target: { value: 'eMARG' } });
    expect(screen.getByRole('link', { name: 'https://emarg.gov.in/' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search sources/i), { target: { value: 'no-such-portal-xyz' } });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByRole('link', { name: 'https://pmgsy.nic.in/' })).toBeTruthy();
  });

  it('handles loading, error/retry, and offline failure states', () => {
    const { unmount } = renderGuide({ initialLoadState: 'loading' });
    expect(screen.getByRole('status').textContent).toMatch(/Loading rural road reporting guide/i);
    unmount();

    const { unmount: unmountErr } = renderGuide({ simulateLoadError: true });
    expect(screen.getByRole('alert').textContent).toMatch(/Could not load guide state/i);
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading guide' }));
    expect(screen.getByRole('tab', { name: 'Authority & Steps' })).toBeTruthy();
    unmountErr();

    renderGuide({ simulateOffline: true, initialTab: 'sources' });
    expect(screen.getAllByText(/Offline mode/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'https://pmgsy.nic.in/' })).toBeTruthy();
  });
});
