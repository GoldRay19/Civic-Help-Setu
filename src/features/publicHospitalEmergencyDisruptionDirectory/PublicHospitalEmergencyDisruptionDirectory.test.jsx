// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicHospitalEmergencyDisruptionDirectory from './PublicHospitalEmergencyDisruptionDirectory.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <PublicHospitalEmergencyDisruptionDirectory {...props} />
    </MemoryRouter>,
  );
}

describe('PublicHospitalEmergencyDisruptionDirectory UI', () => {
  it('displays emergency escalation, issuing authorities, timestamps, and non-inference rule', () => {
    renderDirectory();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Public Hospital Emergency Service Disruption & Alternate Facility Notice Directory/i,
      }),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /112 \(ERSS\)/i }).getAttribute('href')).toBe(
      'tel:112',
    );
    expect(screen.getByRole('link', { name: /108 \(Ambulance/i }).getAttribute('href')).toBe(
      'tel:108',
    );
    expect(screen.getByText(/Never inferred by this directory:/i)).toBeTruthy();
    expect(screen.getAllByText(/Issuing authority:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThan(0);
  });

  it('surfaces stale closure warnings, conflicting referrals side-by-side, and suppresses broken official links', () => {
    renderDirectory();

    const staleNotice = document.getElementById('phed-notice-ed-kerala-wayanad-02');
    expect(within(staleNotice).getByRole('alert').textContent).toMatch(/Stale closure notice:/i);
    const supersededNotice = document.getElementById('phed-notice-ed-delhi-north-08');
    expect(within(supersededNotice).queryByRole('alert')).toBeNull();
    expect(screen.getByText(/Conflicting referral directives detected:/i)).toBeTruthy();
    expect(screen.getByText(/Sub-District Hospital — East Zone/i)).toBeTruthy();
    expect(screen.getByText(/District Headquarters Hospital — Central Zone/i)).toBeTruthy();

    // Broken notice URL must never be rendered as an active anchor.
    const allHrefs = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href') || '');
    expect(allHrefs.some((h) => h.includes('unavailable-sample-notice-404'))).toBe(false);

    // Verified fallback parent portal link is shown inside broken-link warning.
    const brokenNotice = document.getElementById('phed-notice-ed-delhi-central-04');
    expect(
      within(within(brokenNotice).getByRole('alert')).getByRole('link', {
        name: /NCT of Delhi — Health & Family Welfare/i,
      }).getAttribute('href'),
    ).toBe('https://health.delhi.gov.in/');
  });

  it('supports district/facility filtering, empty state, and reset filters', () => {
    renderDirectory();

    fireEvent.change(screen.getByLabelText(/District/i), { target: { value: 'pune' } });
    expect(screen.getByText(/Pune District General Hospital/i)).toBeTruthy();
    expect(screen.queryByText(/Wayanad Sub-District Hospital/i)).toBeNull();

    // Contradictory filter yields EmptyState without implying open status.
    fireEvent.change(screen.getByLabelText(/Facility type/i), {
      target: { value: 'community_health_centre' },
    });
    expect(screen.getByText(/No disruption notices match your filters/i)).toBeTruthy();
    expect(
      screen.getByText(/does NOT confirm an emergency department is open/i),
    ).toBeTruthy();

    const resetButtons = screen.getAllByRole('button', { name: /Reset filters/i });
    fireEvent.click(resetButtons[resetButtons.length - 1]);
    expect(screen.getByText(/Wayanad Sub-District Hospital/i)).toBeTruthy();
  });

  it('renders loading, error with retry, and unavailable-source states', () => {
    renderDirectory();

    const feedSelect = screen.getByLabelText(/Source feed display state/i);

    fireEvent.change(feedSelect, { target: { value: 'loading' } });
    expect(screen.getByText(/Loading official disruption notices/i)).toBeTruthy();

    fireEvent.change(feedSelect, { target: { value: 'error' } });
    expect(screen.getByText(/Could not refresh disruption notices/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading notices/i }));
    expect(screen.getByText(/Pune District General Hospital/i)).toBeTruthy();

    fireEvent.change(feedSelect, { target: { value: 'unavailable' } });
    expect(screen.getByText(/Official notice source temporarily unavailable/i)).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /Return to cached illustrative notices/i }),
    );
    expect(screen.getByText(/Pune District General Hospital/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across Emergency Escalation, Official Sources, and Glossary', () => {
    renderDirectory();

    const noticesTab = screen.getByRole('tab', { name: /Notices & Filters/i });
    noticesTab.focus();
    fireEvent.keyDown(noticesTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Emergency Escalation & Accessible Contacts/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Call 102/i }).getAttribute('href')).toBe('tel:102');

    const escalationTab = screen.getByRole('tab', { name: /Emergency Escalation/i });
    fireEvent.keyDown(escalationTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('heading', { name: /Official Government Sources & Link Health/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Archived Emergency Referral Circular Index/i)).toBeTruthy();
    expect(screen.getAllByText(/https:\/\/mohfw\.gov\.in\//i).length).toBeGreaterThanOrEqual(1);

    const sourcesTab = screen.getByRole('tab', { name: /Official Sources/i });
    fireEvent.keyDown(sourcesTab, { key: 'End' });
    expect(screen.getByRole('heading', { name: /Plain-Language Glossary/i })).toBeTruthy();
  });

  it('validates and redacts local-only notice flag drafts without transmitting data', () => {
    renderDirectory();

    fireEvent.click(screen.getByRole('tab', { name: /Flag Notice \(Local\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate local redacted draft/i }));
    expect(screen.getByText(/Describe the notice issue in at least 12 characters/i)).toBeTruthy();
    expect(screen.getByText(/Confirm that this draft contains no patient names/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What looks wrong with the public notice/i), {
      target: {
        value: 'Gate notice conflicts with district bulletin. Contact 9876543210 or ABHA-11223344.',
      },
    });
    expect(screen.getByText(/Sensitive details detected and masked:/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I confirm this draft contains no patient names/i));
    fireEvent.click(screen.getByRole('button', { name: /Generate local redacted draft/i }));

    const preText = document.querySelector('.phed-code-block').textContent;
    expect(preText).toContain('NOT_SUBMITTED_LOCAL_ONLY');
    expect(preText).not.toContain('9876543210');
    expect(preText).not.toContain('ABHA-11223344');
  });
});
