// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PublicUniversityDisabilityAccommodationTracker from './PublicUniversityDisabilityAccommodationTracker.jsx';
import { STORAGE_KEY } from './storage.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function renderTracker() {
  return render(
    <MemoryRouter>
      <PublicUniversityDisabilityAccommodationTracker />
    </MemoryRouter>,
  );
}

describe('PublicUniversityDisabilityAccommodationTracker integration', () => {
  it('displays non-affiliation notice, jurisdiction isolation warning, conflict & unavailable data, and pagination', async () => {
    const user = userEvent.setup();
    renderTracker();

    expect(screen.getByText(/Not a Government or University Portal/i)).toBeTruthy();
    expect(screen.getByText(/Jurisdiction Isolation Active/i)).toBeTruthy();
    expect(screen.getByText(/Some records need re-verification/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Next Page/i }));
    expect(screen.getAllByText(/Page 2 of 2/i).length).toBeGreaterThanOrEqual(1);

    await user.selectOptions(screen.getByLabelText(/Governing Authority/i), 'auth-state-mh');
    expect(screen.queryByText(/Jurisdiction Isolation Active/i)).toBeNull();
    expect(screen.getByText(/Conflicting Notice Warning/i)).toBeTruthy();
    expect(screen.getByText(/15 minutes\/hour compensatory time/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/Governing Authority/i), 'all');
    await user.type(screen.getByLabelText(/Search notices, offices, or accommodations/i), 'nonexistent-xyz');
    expect(screen.getByText(/No matching university records/i)).toBeTruthy();
  });

  it('runs the 5-step guided preparation workflow with validation, privacy blocking, and redacted summary', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.selectOptions(screen.getByLabelText(/Governing Authority/i), 'auth-central-moe');
    await user.click(screen.getByRole('button', { name: /Use in Guided Preparation/i }));

    // Step 1 -> Step 2
    await user.click(screen.getByRole('button', { name: /Validate & Next Step/i }));
    await user.click(screen.getByLabelText(/Scribe \/ Reader \/ Lab Assistant/i));

    const noteField = screen.getByLabelText(/Optional non-sensitive note/i);
    await user.type(noteField, 'Call 9876543210 with UDID-DL11223344');
    expect(await screen.findByText(/Sensitive Content Blocked for Your Privacy/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Validate & Next Step/i }));
    const alerts = screen.getAllByRole('alert');
    expect(alerts.length).toBeGreaterThanOrEqual(1);
    alerts.forEach((a) => {
      expect(a.textContent).not.toContain('9876543210');
      expect(a.textContent).not.toContain('UDID-DL11223344');
    });

    await user.clear(noteField);
    await user.type(noteField, 'Check December practical exam scribe rules.');
    await user.click(screen.getByRole('button', { name: /Validate & Next Step/i }));

    // Step 3 -> Step 4
    expect(screen.getByText(/Step 3: Review Responsible Office/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Validate & Next Step/i }));

    // Step 4 validation blocks until required checkboxes checked
    await user.click(screen.getByRole('button', { name: /Validate & Next Step/i }));
    expect(screen.getAllByText(/Complete 5 required readiness check/i).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByLabelText(/Confirmed the exact governing university authority/i));
    await user.click(screen.getByLabelText(/Checked whether the university notice is Current/i));
    await user.click(screen.getByLabelText(/Noted the publication date/i));
    await user.click(screen.getByLabelText(/Identified the official EOC/i));
    await user.click(screen.getByLabelText(/Confirmed no UDID, Aadhaar/i));

    await user.click(screen.getByRole('button', { name: /Validate & Next Step/i }));
    const preview = await screen.findByLabelText(/Redacted preparation summary preview/i);
    expect(preview.textContent).toContain('Submitted to any government/university portal: NO');
    expect(preview.textContent).toContain('Scribe / Reader / Lab Assistant');
  });

  it('shows notice version diffs, withdrawn notices, and accessible visual summary tables', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('tab', { name: /3\. Notice Versions & Audit/i }));
    expect(screen.getByText(/Field-by-field comparison/i)).toBeTruthy();
    expect(screen.getByText(/Auditable Event History/i)).toBeTruthy();

    await user.selectOptions(
      screen.getByLabelText(/Select university record/i),
      'rec-ka-tech-sample-03',
    );
    expect(screen.getByText(/Withdrawal Reason/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /4\. Visual Summary/i }));
    expect(screen.getByTestId('chart-compliance-status')).toBeTruthy();
    expect(screen.getByTestId('chart-source-freshness')).toBeTruthy();
    expect(screen.getByText(/Authority Isolation Breakdown/i)).toBeTruthy();
  });

  it('enforces role-aware admin review and flags duplicate submissions', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('tab', { name: /5\. Admin Review Queue/i }));
    await user.type(screen.getByLabelText(/University Name/i), 'Illustrative State Public University — Pune');
    await user.type(screen.getByLabelText(/State \/ UT/i), 'Maharashtra');
    await user.type(screen.getByLabelText(/District/i), 'Pune');
    await user.type(screen.getByLabelText(/Municipality \/ City/i), 'Pune Municipal Corporation');
    await user.type(screen.getByLabelText(/Responsible Office/i), 'Controller of Examinations');
    await user.type(screen.getByLabelText(/Circular \/ Notice Title/i), 'Duplicate circular test notice');
    await user.type(screen.getByLabelText(/Reference Code/i), 'SAMPLE/MH/EXAM/2026/109');
    await user.type(
      screen.getByLabelText(/Plain-Language Summary/i),
      'Testing duplicate detection for an already indexed circular reference.',
    );

    expect(await screen.findByText(/Potential Duplicate Detected/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Validate & Add to Review Queue/i }));
    expect((await screen.findAllByText(/Submitted with duplicate flag/i)).length).toBeGreaterThanOrEqual(1);

    // Switch to reviewer (can flag conflict, cannot approve preview)
    await user.selectOptions(screen.getByLabelText(/Active Review Role/i), 'record_reviewer');
    const approveButtons = screen.getAllByRole('button', { name: /approve for display/i });
    expect(approveButtons[0].disabled).toBe(true);

    // Switch to authority steward and approve preview
    await user.selectOptions(screen.getByLabelText(/Active Review Role/i), 'authority_steward');
    const stewardApprove = screen.getAllByRole('button', { name: /approve for display/i });
    await user.click(stewardApprove[0]);
    expect((await screen.findAllByText(/approved_preview_only/i)).length).toBeGreaterThanOrEqual(1);
  });

  it('recovers an opt-in local draft, supports Hindi, keyboard tabs, error/retry, and Quick Clear', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: '1.0.0',
        consentGiven: true,
        privacyMode: 'local_opt_in',
        step: 2,
        selectedRecordId: 'rec-dl-central-sample-01',
        neededAccommodations: ['compensatory_time'],
        checkedChecklistIds: {},
      }),
    );

    const user = userEvent.setup();
    renderTracker();

    expect(screen.getByText(/Interrupted draft recovered from this browser/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Test Error & Retry State/i }));
    expect(screen.getByText(/Index refresh failed/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /^Retry$/i }));
    expect(await screen.findByText(/Searchable University Compliance Index/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/Language/i), 'hi');
    expect(
      screen.getByText(/सार्वजनिक विश्वविद्यालय दिव्यांग सहायता एवं परीक्षा अनुपालन ट्रैकर/i),
    ).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /1\. अनुपालन सूची/i });
    firstTab.focus();
    await user.keyboard('{End}');
    expect(screen.getByRole('heading', { name: /Primary Citizen Journeys/i })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /त्वरित साफ़ करें/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
