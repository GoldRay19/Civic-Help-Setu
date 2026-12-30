// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DisasterReliefBenefitCoordination6890 from './DisasterReliefBenefitCoordination6890.jsx';
import { STORAGE_KEY } from './schema.js';

describe('DisasterReliefBenefitCoordination6890 UI & states', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows non-government disclaimer, emergency 112/Sachet links, and point-of-use authority metadata', () => {
    render(<DisasterReliefBenefitCoordination6890 referenceDate="2026-12-30" />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByText(/not a government service/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: /Official 112 ERSS Portal/i }).getAttribute('href')).toBe(
      'https://112.gov.in/'
    );
    expect(
      screen.getByRole('link', { name: /Sachet Live Disaster Alerts/i }).getAttribute('href')
    ).toBe('https://sachet.ndma.gov.in/');
    expect(screen.getByText(/4-Tier Public Authority Map/i)).toBeTruthy();
    expect(screen.getAllByText(/Last verified/i).length).toBeGreaterThanOrEqual(4);
  });

  it('supports keyboard tab navigation across ArrowRight, ArrowLeft, End, and Home', async () => {
    const user = userEvent.setup();
    render(<DisasterReliefBenefitCoordination6890 referenceDate="2026-12-30" />);

    const navTab = screen.getByRole('tab', { name: 'Guided Navigator' });
    navTab.focus();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Multi-Agency Matrix' }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Privacy & Storage' }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Sources & Corrections' }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'Guided Navigator' }).getAttribute('aria-selected')).toBe('true');
  });

  it('updates jurisdiction guidance for Delhi UDMA exclusion and MP unavailable HTTPS source', async () => {
    const user = userEvent.setup();
    render(<DisasterReliefBenefitCoordination6890 referenceDate="2026-12-30" />);

    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);
    await user.selectOptions(stateSelect, 'DL');
    expect(screen.getByText(/Delhi NCT statutory note/i)).toBeTruthy();

    await user.selectOptions(stateSelect, 'MP');
    expect(screen.getAllByText(/Madhya Pradesh SDMA \(HTTPS Status Unconfirmed\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Direct URL unavailable/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders loading, offline, empty, validation, and error-boundary recovery states', async () => {
    const user = userEvent.setup();

    // Loading state
    const { unmount: unmountLoad } = render(
      <DisasterReliefBenefitCoordination6890 initialLoading referenceDate="2026-12-30" />
    );
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText(/Loading jurisdiction rules/i)).toBeTruthy();
    unmountLoad();

    // Error state + reset
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount: unmountErr } = render(
      <DisasterReliefBenefitCoordination6890 forceError referenceDate="2026-12-30" />
    );
    expect(screen.getByRole('alert').textContent).toMatch(/Unable to display Disaster Relief workflow/i);
    errSpy.mockRestore();
    unmountErr();

    // Offline + Validation + Empty states
    render(<DisasterReliefBenefitCoordination6890 referenceDate="2026-12-30" />);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();

    // Validation on unchecking last loss category
    const houseCheckbox = screen.getByLabelText(/House damage \/ shelter displacement/i);
    const foodCheckbox = screen.getByLabelText(/Immediate rations \/ clothing/i);
    await user.click(houseCheckbox);
    await user.click(foodCheckbox);
    expect(screen.getByRole('alert').textContent).toMatch(/Select at least one impact/i);

    // Empty state in Statuses & recovery reset
    await user.click(screen.getByRole('tab', { name: 'Stages & Statuses' }));
    const statusSearch = screen.getByLabelText(/Search status text/i);
    await user.type(statusSearch, 'no-such-status-token');
    expect(screen.getByText(/No status explanations matched/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Reset status filters/i }));
    expect(screen.getByText(/Pending field verification \/ Panchnama/i)).toBeTruthy();

    // Empty state + correction validation on Sources tab
    await user.click(screen.getByRole('tab', { name: 'Sources & Corrections' }));
    await user.type(screen.getByLabelText(/Search sources/i), 'zzz-nonexistent');
    expect(screen.getByText(/No official source records matched/i)).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: /Reset source filters/i })[0]);
    expect(screen.getAllByText(/MHA Disaster Management Division/i).length).toBeGreaterThanOrEqual(1);

    await user.type(screen.getByLabelText(/Official HTTPS URL/i), 'https://evil.example.com');
    await user.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    expect(screen.getByText(/allowlisted official government\/regulator domain/i)).toBeTruthy();
    expect(screen.getByText(/at least 15 characters/i)).toBeTruthy();
  });

  it('warns on PII in session notes, excludes notes from localStorage, and jumps from authority card to correction draft', async () => {
    const user = userEvent.setup();
    render(<DisasterReliefBenefitCoordination6890 referenceDate="2026-12-30" />);

    // Documents tab: live PII warning + masked preview
    await user.click(screen.getByRole('tab', { name: 'Documents & Export' }));
    await user.type(screen.getByLabelText(/Optional tracking reference/i), 'ODR-2026-5566');
    expect(screen.getByText('****5566')).toBeTruthy();
    await user.type(
      screen.getByLabelText(/Optional preparation notes/i),
      'My Aadhaar is 1234 5678 9012 and phone 9876543210'
    );
    expect(screen.getByRole('alert').textContent).toMatch(/Sensitive data detected/i);
    expect(screen.getByText(/\[REDACTED-ID-NUMBER\]/)).toBeTruthy();

    // Privacy tab: opt-in persists selections ONLY, clear deletes key
    await user.click(screen.getByRole('tab', { name: 'Privacy & Storage' }));
    await user.click(screen.getByLabelText(/Save non-sensitive selections on this device/i));
    const saved = window.localStorage.getItem(STORAGE_KEY);
    expect(saved).toBeTruthy();
    expect(saved).not.toContain('1234 5678 9012');
    expect(saved).not.toContain('ODR-2026-5566');

    await user.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    // Jump from authority card -> pre-filled redacted correction draft
    await user.click(screen.getByRole('tab', { name: 'Guided Navigator' }));
    const reportBtns = screen.getAllByRole('button', { name: /Report incorrect info/i });
    await user.click(reportBtns[0]);
    expect(screen.getByRole('tab', { name: 'Sources & Corrections' }).getAttribute('aria-selected')).toBe('true');

    await user.type(
      screen.getByLabelText(/What changed or needs correction/i),
      'Portal URL redirected; my test phone is 9876543210.'
    );
    await user.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    const draftRegion = screen.getByText(/Local Redacted Draft Ready/i).closest('.drbc-draft-output');
    expect(within(draftRegion).getAllByText(/isPublicView: false/i).length).toBeGreaterThanOrEqual(1);
    expect(draftRegion.textContent).toContain('[REDACTED-PHONE]');
    expect(draftRegion.textContent).not.toContain('9876543210');
  });
});
