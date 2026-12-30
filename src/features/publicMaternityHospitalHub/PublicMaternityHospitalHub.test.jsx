// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PublicMaternityHospitalHub from './PublicMaternityHospitalHub.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function renderHub(props = {}) {
  return render(
    <MemoryRouter>
      <PublicMaternityHospitalHub {...props} />
    </MemoryRouter>,
  );
}

describe('PublicMaternityHospitalHub', () => {
  it('renders emergency disclaimer, accessible tel links, single h1, and skip link', () => {
    renderHub();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText('Skip to main content').getAttribute('href')).toBe(
      '#pmh-main-content',
    );
    expect(
      screen.getByText(/Emergency obstetric care comes first/i),
    ).toBeTruthy();

    expect(
      screen.getByRole('link', { name: /Call 112/i }).getAttribute('href'),
    ).toBe('tel:112');
    expect(
      screen.getByRole('link', { name: /Call 108/i }).getAttribute('href'),
    ).toBe('tel:108');
    expect(
      screen.getByRole('link', { name: /Call 102/i }).getAttribute('href'),
    ).toBe('tel:102');
    expect(
      screen.getByRole('link', { name: /Call 104/i }).getAttribute('href'),
    ).toBe('tel:104');
  });

  it('supports keyboard navigation across the tablist', () => {
    renderHub();

    const tabs = screen.getAllByRole('tab');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[3], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');
  });

  it('filters directory, shows honest unverified-state fallback, and handles empty results', async () => {
    const user = userEvent.setup();
    renderHub();

    const jurisdictionSelect = screen.getByLabelText('Jurisdiction');
    await user.selectOptions(jurisdictionSelect, 'other_state_unverified');
    expect(screen.getByText(/not yet verified in this hub/i)).toBeTruthy();
    expect(
      screen.getByText('Other States & UTs — Facility-Level Listings Not Yet Verified'),
    ).toBeTruthy();

    const searchInput = screen.getByLabelText('Search keywords');
    await user.type(searchInput, 'no-such-maternity-portal-zzz');
    expect(screen.getByText('No matching verified directory entries')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByText(/Online Registration System \(ORS\)/i)).toBeTruthy();
  });

  it('displays stale/aging badges and blocks unsafe URLs when given synthetic entries', () => {
    renderHub({
      referenceDate: '2026-12-30',
      directoryEntries: [
        {
          id: 'stale-item',
          title: 'Older Circular Sample',
          authority: 'Test State Health Dept',
          jurisdictionId: 'national',
          jurisdictionLabel: 'Test State',
          hostTypeLabel: 'Official .gov.in portal',
          channelType: 'facility_registry',
          careStages: ['routine_anc'],
          sourceUrl: 'https://www.mohfw.gov.in/',
          lastVerifiedDate: '2026-01-01',
          plainSummary: 'Synthetic stale record for testing.',
          appointmentMethod: 'Check desk.',
          accessibilityAndContactNote: 'Walk-in desk.',
          limitations: 'Outdated.',
          fallbackAdvice: 'Call desk.',
        },
        {
          id: 'blocked-item',
          title: 'Unsafe Link Sample',
          authority: 'Unknown',
          jurisdictionId: 'national',
          jurisdictionLabel: 'Test',
          hostTypeLabel: 'Unverified',
          channelType: 'appointment_portal',
          careStages: ['routine_anc'],
          sourceUrl: 'http://fake.example/maternity',
          lastVerifiedDate: '2026-12-30',
          plainSummary: 'Synthetic unsafe link record.',
          appointmentMethod: 'None.',
          accessibilityAndContactNote: 'None.',
          limitations: 'Unsafe link.',
          fallbackAdvice: 'Avoid.',
        },
      ],
    });

    expect(screen.getByText(/Outdated \(> 180 days\)/i)).toBeTruthy();
    expect(
      screen.getByText(/Blocked: source URL did not pass official HTTPS allowlist check/i),
    ).toBeTruthy();
  });

  it('switches referral pathway to urgent alert mode for emergencies', async () => {
    const user = userEvent.setup();
    renderHub();

    await user.click(screen.getByRole('tab', { name: /Referral Pathways/i }));
    const panel = screen.getByRole('tabpanel', { name: /Referral Pathways/i });
    const stageSelect = within(panel).getByLabelText('Care stage');
    await user.selectOptions(stageSelect, 'emergency_labour');

    expect(within(panel).getByText('Urgent action required')).toBeTruthy();
    expect(within(panel).getByText(/Do not wait for routine OPD hours/i)).toBeTruthy();
    expect(within(panel).getByText(/Emergency Caesarean section/i)).toBeTruthy();
  });

  it('validates optional verification notes, rejects sensitive data, and handles clipboard fallback', async () => {
    const user = userEvent.setup();
    renderHub();

    await user.click(screen.getByRole('tab', { name: /Unavailable Info Fallback/i }));
    const panel = screen.getByRole('tabpanel', { name: /Unavailable Info Fallback/i });

    await user.selectOptions(
      within(panel).getByLabelText(/What happened when you opened the official source/i),
      'portal_unavailable',
    );
    expect(within(panel).getByText(/Do not delay care waiting for a website/i)).toBeTruthy();

    await user.type(
      within(panel).getByLabelText(/Notice date/i),
      '2026-02-30',
    );
    await user.type(
      within(panel).getByLabelText(/Non-sensitive verification notes/i),
      'ABHA 12-3456-7890-1234',
    );
    await user.click(within(panel).getByRole('button', { name: /Validate & generate brief/i }));

    expect(within(panel).getByText(/valid real calendar date/i)).toBeTruthy();
    expect(within(panel).getByText(/Remove sensitive personal\/health identifiers/i)).toBeTruthy();

    // Fix inputs with clean synthetic values and simulate clipboard rejection
    await user.clear(within(panel).getByLabelText(/Notice date/i));
    await user.type(within(panel).getByLabelText(/Notice date/i), '2026-01-10');
    await user.clear(within(panel).getByLabelText(/Non-sensitive verification notes/i));
    await user.type(
      within(panel).getByLabelText(/Non-sensitive verification notes/i),
      'Confirm referral slip hours directly.',
    );
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    await user.click(within(panel).getByRole('button', { name: /Validate & generate brief/i }));
    expect(within(panel).getByLabelText('Generated verification brief').textContent).toContain(
      'Confirm referral slip hours directly.',
    );
    expect(within(panel).getByText(/Verification cautions/i)).toBeTruthy();

    await user.click(within(panel).getByRole('button', { name: /Copy brief text/i }));
    expect(await within(panel).findByText(/Could not copy automatically/i)).toBeTruthy();
  });

  it('persists only checklist IDs and degrades gracefully when localStorage fails', async () => {
    const user = userEvent.setup();
    renderHub();

    await user.click(screen.getByRole('tab', { name: /Checklist & Contacts/i }));
    const panel = screen.getByRole('tabpanel', { name: /Checklist & Contacts/i });
    const checkboxes = within(panel).getAllByRole('checkbox');

    await user.click(checkboxes[0]);
    expect(within(panel).getByText('1/8')).toBeTruthy();
    const stored = JSON.parse(
      window.localStorage.getItem('civic-help-setu:public-maternity-hub:v1'),
    );
    expect(stored).toEqual({ version: 1, checkedIds: ['chk-emergency-plan'] });

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    await user.click(checkboxes[1]);
    expect(within(panel).getByText('2/8')).toBeTruthy();
    expect(within(panel).getByText(/browser storage is unavailable/i)).toBeTruthy();

    await user.click(within(panel).getByRole('button', { name: /Clear saved checklist/i }));
    expect(within(panel).getByText('0/8')).toBeTruthy();
  });
});
