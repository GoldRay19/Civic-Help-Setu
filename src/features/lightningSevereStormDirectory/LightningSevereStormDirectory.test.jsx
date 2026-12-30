// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import catalog from './catalog.js';
import LightningSevereStormDirectory from './LightningSevereStormDirectory.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <LightningSevereStormDirectory {...props} />
    </MemoryRouter>
  );
}

const REVISED_FIXTURE = {
  ...catalog,
  advisories: [
    {
      id: 'imd-squall-test',
      version: 1,
      status: 'issued',
      advisoryClass: 'time_bounded_alert',
      hazards: ['thunderstorm', 'lightning'],
      title: 'Test district squall warning',
      authority: 'India Meteorological Department',
      jurisdictionCode: 'OD',
      jurisdictionLabel: 'Odisha (test fixture)',
      sourceUrl: 'https://mausam.imd.gov.in/',
      publishedAt: '2026-12-30T06:00:00Z',
      effectiveFrom: '2026-12-30T06:00:00Z',
      expiresAt: '2026-12-30T18:00:00Z',
      lastVerifiedDate: '2026-12-30',
      checkedAt: '2026-12-30T08:00:00Z',
      plainSummary: 'Initial squall warning.',
      technicalSummary: 'Initial convective cell squall bulletin.',
      uncertaintyNote: 'Verify live status on IMD.',
      changeNote: null,
    },
    {
      id: 'imd-squall-test',
      version: 2,
      status: 'revised',
      advisoryClass: 'time_bounded_alert',
      hazards: ['thunderstorm', 'lightning'],
      title: 'Test district squall warning (extended)',
      authority: 'India Meteorological Department',
      jurisdictionCode: 'OD',
      jurisdictionLabel: 'Odisha (test fixture)',
      sourceUrl: 'https://mausam.imd.gov.in/',
      publishedAt: '2026-12-30T10:00:00Z',
      effectiveFrom: '2026-12-30T10:00:00Z',
      expiresAt: '2026-12-30T22:00:00Z',
      lastVerifiedDate: '2026-12-30',
      checkedAt: '2026-12-30T10:05:00Z',
      plainSummary: 'Extended warning until 22:00 UTC.',
      technicalSummary: 'Revised validity through 22:00 UTC due to persistent squall line.',
      uncertaintyNote: 'Verify live status on IMD.',
      changeNote: 'Extended expiry from 18:00 UTC to 22:00 UTC.',
    },
    {
      id: 'imd-expired-test',
      version: 1,
      status: 'issued',
      advisoryClass: 'time_bounded_alert',
      hazards: ['hail'],
      title: 'Expired hail advisory fixture',
      authority: 'India Meteorological Department',
      jurisdictionCode: 'UK',
      jurisdictionLabel: 'Uttarakhand (test fixture)',
      sourceUrl: 'https://mausam.imd.gov.in/',
      publishedAt: '2026-12-28T06:00:00Z',
      effectiveFrom: '2026-12-28T06:00:00Z',
      expiresAt: '2026-12-28T12:00:00Z',
      lastVerifiedDate: '2026-12-30',
      checkedAt: '2026-12-30T08:00:00Z',
      plainSummary: 'Past hail advisory.',
      technicalSummary: 'Expired hail warning fixture.',
      uncertaintyNote: 'Do not treat as active.',
      changeNote: null,
    },
    {
      id: 'unavailable-district-source',
      version: 1,
      status: 'unavailable',
      advisoryClass: 'unavailable_source',
      hazards: ['lightning'],
      title: 'Unavailable official feed fixture',
      authority: 'Unverified source placeholder',
      jurisdictionCode: 'MP',
      jurisdictionLabel: 'Madhya Pradesh',
      sourceUrl: null,
      publishedAt: null,
      effectiveFrom: null,
      expiresAt: null,
      lastVerifiedDate: '2026-12-30',
      checkedAt: '2026-12-30T08:00:00Z',
      plainSummary: 'Source unavailable right now.',
      technicalSummary: 'HTTPS source unverified.',
      uncertaintyNote: 'Use IMD or SACHET instead.',
      changeNote: null,
    },
  ],
};

describe('LightningSevereStormDirectory UI', () => {
  it('shows loading state and recovers after a loader error via Retry', async () => {
    let rejectFirst;
    const loader = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectFirst = reject;
          })
      )
      .mockResolvedValueOnce(catalog);

    renderDirectory({ load: loader, referenceNow: '2026-12-30' });

    const loadingStatus = screen.getByRole('status');
    expect(loadingStatus.getAttribute('aria-busy')).toBe('true');
    expect(loadingStatus.textContent).toContain('Loading verified advisory directory');

    await waitFor(() => expect(loader).toHaveBeenCalledTimes(1));
    rejectFirst(new Error('Network offline'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Advisory directory unavailable');

    fireEvent.click(screen.getByRole('button', { name: 'Retry loading directory' }));
    expect(
      await screen.findByRole('heading', { level: 3, name: /IMD district-wise severe weather/ })
    ).toBeTruthy();
  });

  it('handles empty advisory datasets and empty filter matches with non-safety warning', async () => {
    renderDirectory({
      load: async () => ({ ...catalog, advisories: [] }),
      referenceNow: '2026-12-30',
    });
    expect(await screen.findByText('No matching advisories')).toBeTruthy();
    expect(screen.getByText(/does not mean weather conditions are safe/)).toBeTruthy();
  });

  it('renders revised warnings, outdated advisories, unavailable sources without broken links, and stale banner', async () => {
    renderDirectory({
      load: async () => REVISED_FIXTURE,
      referenceNow: '2026-12-30T12:00:00Z',
    });

    const activeCard = (await screen.findByText('Test district squall warning (extended)')).closest('article');
    expect(activeCard.getAttribute('data-status')).toBe('current');
    expect(activeCard.textContent).toContain('[ACTIVE]');

    const toggleHistoryBtn = within(activeCard).getByRole('button', { name: /Show revision history \(2\)/ });
    expect(toggleHistoryBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggleHistoryBtn);
    expect(toggleHistoryBtn.getAttribute('aria-expanded')).toBe('true');
    expect(within(activeCard).getByText(/Version 1 · issued \(earlier revision\)/)).toBeTruthy();
    expect(within(activeCard).getByText(/Extended expiry from 18:00 UTC to 22:00 UTC/)).toBeTruthy();

    const expiredCard = screen.getByText('Expired hail advisory fixture').closest('article');
    expect(expiredCard.getAttribute('data-status')).toBe('expired');
    expect(expiredCard.textContent).toContain('[EXPIRED]');

    const unavailableCard = screen.getByText('Unavailable official feed fixture').closest('article');
    expect(unavailableCard.getAttribute('data-status')).toBe('unavailable_source');
    expect(within(unavailableCard).queryAllByRole('link')).toHaveLength(0);
    expect(unavailableCard.textContent).toContain('Link withheld because official source is unavailable');

    // Hiding expired entries removes expired fixture while preserving active alert
    fireEvent.click(screen.getByLabelText('Show expired, superseded, and cancelled entries'));
    expect(screen.queryByText('Expired hail advisory fixture')).toBeNull();
    expect(screen.getByText('Test district squall warning (extended)')).toBeTruthy();

    // Re-render past 30-day review window to confirm stale-data banner
    cleanup();
    renderDirectory({
      load: async () => catalog,
      referenceNow: '2027-02-15',
    });
    expect(await screen.findByText(/Stale-data warning:/)).toBeTruthy();
  });

  it('shows missing district coverage fallback and handles unavailable state portal', async () => {
    renderDirectory({ referenceNow: '2026-12-30' });
    await screen.findByText(/District disaster-management contacts/);

    fireEvent.change(screen.getByLabelText('District name lookup'), {
      target: { value: 'Wayanad' },
    });
    expect(screen.getByText('Missing district coverage')).toBeTruthy();
    expect(screen.getByText(/Do not assume there is no storm alert or control room/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('District name lookup'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('State or UT (contacts)'), {
      target: { value: 'MP' },
    });
    expect(screen.getByText('State portal HTTPS source unavailable')).toBeTruthy();
  });

  it('supports plain-language toggle, low-bandwidth mode, print action, and PII-redacted drafts', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderDirectory({ load: async () => REVISED_FIXTURE, referenceNow: '2026-12-30T12:00:00Z' });
    await screen.findByText('Test district squall warning (extended)');

    // Plain-language toggle switches to technical summary
    expect(screen.getByText('Extended warning until 22:00 UTC.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Plain-language summaries'));
    expect(screen.getByText(/Revised validity through 22:00 UTC/)).toBeTruthy();

    // Low-bandwidth mode adds text-first summary panel and auto-expands revision history
    fireEvent.click(screen.getByLabelText('Low-bandwidth mode'));
    expect(screen.getByText('Plain-text low-bandwidth summary')).toBeTruthy();
    expect(screen.getByLabelText('Plain-text summary of matching advisories').textContent).toContain('[ACTIVE]');

    fireEvent.click(screen.getByRole('button', { name: 'Print summary' }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    // Flag update pre-fills entry ID and redacts sensitive info locally
    fireEvent.click(screen.getByRole('button', { name: 'Flag update for imd-squall-test' }));
    fireEvent.change(screen.getByLabelText(/What changed\?/), {
      target: { value: 'Reach me at 9876543210 or test@example.org regarding update' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Generate redacted draft' }));
    const draftNotice = await screen.findByText('Local redacted draft ready (not submitted to any server)');
    const draftBox = draftNotice.parentElement;
    expect(draftBox.textContent).toContain('Directory Entry: imd-squall-test');
    expect(draftBox.textContent).toContain('Sensitive pattern detected and redacted automatically.');
    expect(draftBox.textContent).not.toContain('9876543210');
    expect(draftBox.textContent).not.toContain('test@example.org');
  });

  it('meets screen-reader presentation checks (single h1, landmarks, descriptive links, no color-only status)', async () => {
    renderDirectory({ referenceNow: '2026-12-30' });
    await screen.findByText(/Official advisories and guidance/);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Page sections' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Reading and bandwidth preferences' })).toBeTruthy();

    const links = screen.getAllByRole('link');
    links.forEach((link) => {
      const text = link.textContent.trim().toLowerCase();
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toBe('read more');
      expect(text).not.toBe('click here');
    });

    // Status badges carry explicit text prefixes
    expect(screen.getAllByText(/\[GUIDANCE\]/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\[LIVE PORTAL\]/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\[UNAVAILABLE\]/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\[EXPIRED\]/).length).toBeGreaterThan(0);
  });
});
