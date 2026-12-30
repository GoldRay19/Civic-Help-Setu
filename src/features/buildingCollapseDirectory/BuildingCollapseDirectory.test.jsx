// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BuildingCollapseDirectory from './BuildingCollapseDirectory.jsx';
import { clearDirectoryState } from './storage.js';
import { STORAGE_KEY } from './schema.js';

const REF_DATE = '2026-12-30';

function renderPage(props = {}) {
  return render(
    <MemoryRouter initialEntries={['/learn/building-collapse-public-assistance-directory']}>
      <BuildingCollapseDirectory referenceDate={REF_DATE} {...props} />
    </MemoryRouter>
  );
}

describe('BuildingCollapseDirectory UI (#8036)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearDirectoryState();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders safety rules, emergency quick-dial, stale-data and unavailable-source banners, and separate counts', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Building Collapse Public Assistance & Relief Coordination Directory'
    );
    expect(screen.getByText(/Do not enter damaged structures/i)).toBeTruthy();
    expect(screen.getByText(/Do not interfere with responders/i)).toBeTruthy();
    expect(screen.getByText(/No victim identities or unverified casualties/i)).toBeTruthy();

    const quickDial = screen.getByRole('region', { name: /Immediate pan-India emergency numbers/i });
    expect(within(quickDial).getByRole('link', { name: /^112\s+All-in-One/i }).getAttribute('href')).toBe('tel:112');
    expect(within(quickDial).getByRole('link', { name: /^108\s+Ambulance/i }).getAttribute('href')).toBe('tel:108');
    expect(within(quickDial).getByRole('link', { name: /^101\s+Fire/i }).getAttribute('href')).toBe('tel:101');
    expect(within(quickDial).getByRole('link', { name: /^1070\b/i }).getAttribute('href')).toBe('tel:1070');
    expect(within(quickDial).getByRole('link', { name: /^1077\b/i }).getAttribute('href')).toBe('tel:1077');
    expect(screen.getByText(/Stale-Data & Location Warning/i)).toBeTruthy();
    expect(screen.getByText(/Live Sources Unavailable \(No Data Invented\)/i)).toBeTruthy();
    expect(screen.getByText('Unverified community leads')).toBeTruthy();
  });

  it('filters records and displays empty state with recovery button', () => {
    renderPage();

    const search = screen.getByLabelText(/Search services, helplines, or area/i);
    fireEvent.change(search, { target: { value: 'zzzz-no-such-service' } });

    expect(screen.getByText('No matching official records')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset search & filters' }));
    expect(screen.getByText(/Emergency Response Support System/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all sections', () => {
    renderPage();

    const officialTab = screen.getByRole('tab', { name: /Official Directory/i });
    const leadsTab = screen.getByRole('tab', { name: /Community Leads/i });
    const exportTab = screen.getByRole('tab', { name: /Contact Sheet/i });
    const sourcesTab = screen.getByRole('tab', { name: /Sources & Ownership/i });

    officialTab.focus();
    fireEvent.keyDown(officialTab, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(leadsTab);
    expect(leadsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(leadsTab, { key: 'End' });
    expect(document.activeElement).toBe(sourcesTab);
    expect(screen.getByText(/Source Ownership, Update Process & Limitations/i)).toBeTruthy();

    fireEvent.keyDown(sourcesTab, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(exportTab);

    fireEvent.keyDown(exportTab, { key: 'Home' });
    expect(document.activeElement).toBe(officialTab);
  });

  it('blocks victim identities/casualties, flags duplicate & stale community leads, and supports removal', () => {
    renderPage();

    fireEvent.click(screen.getByRole('tab', { name: /Community Leads/i }));

    // Attempt unsafe victim/casualty entry
    fireEvent.change(screen.getByLabelText(/Service \/ desk \/ shelter name/i), {
      target: { value: 'NDMA Control Room' },
    });
    fireEvent.change(screen.getByLabelText(/District \/ city \/ ward/i), {
      target: { value: 'New Delhi' },
    });
    fireEvent.change(screen.getByLabelText(/Public desk phone/i), {
      target: { value: '+91-11-26701728' },
    });
    fireEvent.change(screen.getByLabelText(/Last-checked date/i), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText(/Plain-language access/i), {
      target: { value: 'Victim: Asha Devi, 4 dead reported' },
    });
    fireEvent.click(screen.getByLabelText(/I confirm this lead includes no victim names/i));
    fireEvent.click(screen.getByRole('button', { name: 'Add unverified local lead' }));

    expect(
      screen.getByText(/Do not submit victim names, missing-person identities, or unverified casualty counts/i)
    ).toBeTruthy();

    // Fix note and submit valid stale + duplicate lead
    fireEvent.change(screen.getByLabelText(/Plain-language access/i), {
      target: { value: 'Confirm status directly before visiting.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add unverified local lead' }));

    expect(screen.getByText(/Community-Submitted Lead \(Unverified\)/i)).toBeTruthy();
    expect(screen.getByText(/Possible duplicate listing:/i)).toBeTruthy();
    expect(screen.getByText(/confirmed vs community lead/i)).toBeTruthy();
    expect(screen.getByText(/Stale location \/ reference warning:/i)).toBeTruthy();
    expect(screen.getByText(/Possible Duplicate Listings Detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Remove local lead' }));
    expect(screen.getByText('No local community leads recorded')).toBeTruthy();
  });

  it('keeps contact-sheet exports safe, excludes leads by default, and triggers downloads', () => {
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderPage({
      initialCommunityLeads: [
        {
          id: 'lead-export-test',
          name: 'Local School Camp',
          category: 'temporary_shelter',
          tier: 'community_lead',
          stateCodes: ['DL'],
          jurisdiction: 'South Delhi',
          serviceDescription: 'Verify camp status before travel.',
          phones: [],
          sourceUrl: null,
          issuingAuthority: 'Community-submitted lead',
          lastVerifiedDate: '2026-12-20',
          verificationStatus: 'unverified_lead',
          locationStatus: 'unverified',
          isUserSubmitted: true,
        },
      ],
    });

    fireEvent.click(screen.getByRole('tab', { name: /Contact Sheet/i }));
    const preview = screen.getByLabelText('Plain-text contact sheet preview');
    expect(preview.textContent).not.toContain('Local School Camp');

    fireEvent.click(screen.getByLabelText(/Include unverified local community leads/i));
    expect(preview.textContent).toContain('[UNVERIFIED LEAD] Local School Camp');

    fireEvent.click(screen.getByRole('button', { name: 'Download Plain Text (.txt)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download CSV (.csv)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download JSON (.json)' }));

    expect(createObjectURL).toHaveBeenCalledTimes(3);
    expect(clickSpy).toHaveBeenCalledTimes(3);
  });

  it('supports loading, error with retry, and unavailable-source states while preserving 112 fallback', async () => {
    const { unmount } = renderPage({ initialStatus: 'loading' });
    expect(screen.getByText('Loading relief directory')).toBeTruthy();
    unmount();

    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce({ status: 'unavailable', records: [] });

    renderPage({
      initialStatus: 'error',
      initialErrorMessage: 'Source timeout',
      loadDirectory: loader,
    });
    expect(screen.getByRole('alert').textContent).toContain('Unable to load directory updates');
    expect(screen.getByText(/Emergency Fallback \(Works Offline\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByText('Network down')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => {
      expect(screen.getByText('Directory Source Currently Unavailable')).toBeTruthy();
    });
    expect(screen.getByText(/Emergency Fallback \(Works Offline\)/i)).toBeTruthy();
  });

  it('supports opt-in local storage and one-click Clear all local data', () => {
    renderPage();

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    fireEvent.click(screen.getByLabelText(/Opt in to save filters and redacted local leads/i));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Clear all local data' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
