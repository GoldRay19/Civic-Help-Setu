// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApprenticeshipComplianceExplorer from './ApprenticeshipComplianceExplorer.jsx';
import { FIXTURE_REFERENCE_NOW } from './__fixtures__/apprenticeshipFixtures.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (typeof localStorage !== 'undefined') localStorage.clear();
});

describe('ApprenticeshipComplianceExplorer (#4904)', () => {
  it('renders separated 6-field evidence cards, non-certification boundary, and distinguishes registry facts from employer claims', () => {
    render(<ApprenticeshipComplianceExplorer offlineOverride={true} referenceNow={FIXTURE_REFERENCE_NOW} />);

    expect(screen.getByText(/No Compliance Certification:/i)).toBeTruthy();
    expect(screen.getByText(/Registry Facts vs\. Employer Claims:/i)).toBeTruthy();
    expect(screen.getByText(/Distinct from general internship discovery/i)).toBeTruthy();

    const employerCard = document.querySelector('[data-field-key="employer"]');
    const establishmentCard = document.querySelector('[data-field-key="establishment"]');
    const tradeCard = document.querySelector('[data-field-key="trade"]');
    const durationCard = document.querySelector('[data-field-key="trainingDuration"]');
    const stipendCard = document.querySelector('[data-field-key="stipendDisclosure"]');
    const mentorCard = document.querySelector('[data-field-key="mentorDetails"]');

    expect(employerCard.getAttribute('data-origin')).toBe('registry_fact');
    expect(employerCard.getAttribute('data-regulator-confirmed')).toBe('true');
    expect(establishmentCard.getAttribute('data-origin')).toBe('registry_fact');
    expect(tradeCard.getAttribute('data-origin')).toBe('registry_fact');
    expect(durationCard.getAttribute('data-origin')).toBe('registry_fact');
    expect(stipendCard.getAttribute('data-origin')).toBe('employer_claim');
    expect(stipendCard.getAttribute('data-regulator-confirmed')).toBe('false');
    expect(mentorCard.getAttribute('data-origin')).toBe('employer_claim');
    expect(mentorCard.getAttribute('data-regulator-confirmed')).toBe('false');
  });

  it('compares disclosed terms against official guidance and refuses compliance certification prompts', async () => {
    const user = userEvent.setup();
    render(<ApprenticeshipComplianceExplorer offlineOverride={true} referenceNow={FIXTURE_REFERENCE_NOW} />);

    await user.click(screen.getByRole('button', { name: /CNC Machinist/i }));
    await user.click(screen.getByRole('tab', { name: /Compare vs\. Official Guidance/i }));

    expect(screen.getByText(/below_prescribed_floor/i)).toBeTruthy();
    expect(screen.getByText(/cites_superseded_notice/i)).toBeTruthy();

    await user.type(
      screen.getByLabelText(/Ask a compliance verification question/i),
      'Please certify this employer compliance score'
    );
    await user.click(screen.getByRole('button', { name: /Check Guidance Boundary/i }));
    expect(screen.getAllByText(/does NOT certify employer compliance/i).length).toBeGreaterThanOrEqual(2);
  });

  it('tracks notice and eligibility changes and supports pre-joining checklist ticks', async () => {
    const user = userEvent.setup();
    render(<ApprenticeshipComplianceExplorer offlineOverride={true} referenceNow={FIXTURE_REFERENCE_NOW} />);

    const noticesTab = screen.getByRole('tab', { name: /Notice & Eligibility Changes/i });
    await user.click(noticesTab);
    expect(screen.getByText(/NAPS-2 Direct Benefit Transfer/i)).toBeTruthy();
    expect(screen.getByText(/NATS 2\.0 Eligibility Window/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /Pre-Joining Checklist/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    await user.click(checkboxes[0]);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1');
  });

  it('blocks accusatory language in discrepancy reporting before sending network requests and submits neutral mismatches', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        reportId: 'ACE-1234-5678',
        buckets: [],
        displayTotal: '< 5 (suppressed)',
        suppressionThreshold: 5,
      }),
    });
    vi.stubGlobal('fetch', fetchSpy);

    render(<ApprenticeshipComplianceExplorer offlineOverride={false} initialTab="reports" referenceNow={FIXTURE_REFERENCE_NOW} />);

    const mismatchBox = screen.getByLabelText(/Neutral Observed Mismatch/i);
    await user.type(mismatchBox, 'This employer is running a fraud scam');
    await user.click(
      screen.getByLabelText(/I confirm this observation contains zero personal identifiers/i)
    );
    await user.click(screen.getByRole('button', { name: /Queue Neutral Discrepancy Observation/i }));

    expect(screen.getByText(/Blocked accusatory wording/i)).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalledWith(
      '/api/apprenticeship-compliance-reports',
      expect.objectContaining({ method: 'POST' })
    );

    await user.clear(mismatchBox);
    await user.type(mismatchBox, 'Disclosed stipend Rs. 5,800/month differs from Rs. 7,000 ITI statutory floor.');
    await user.click(screen.getByRole('button', { name: /Queue Neutral Discrepancy Observation/i }));
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/apprenticeship-compliance-reports',
      expect.objectContaining({ method: 'POST' })
    );
    expect(screen.getByText(/Observation ACE-1234-5678 queued for human review/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across explorer sections', async () => {
    const user = userEvent.setup();
    render(<ApprenticeshipComplianceExplorer offlineOverride={true} referenceNow={FIXTURE_REFERENCE_NOW} />);
    const firstTab = screen.getByRole('tab', { name: /Opportunity Evidence/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /Compare vs\. Official Guidance/i }).getAttribute('aria-selected')).toBe('true');
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /Discrepancy Reporting/i }).getAttribute('aria-selected')).toBe('true');
    await user.keyboard('{Home}');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });
});
