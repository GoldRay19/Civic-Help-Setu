// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MunicipalBuildingSafetyReferralWorkflow from './MunicipalBuildingSafetyReferralWorkflow.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <MunicipalBuildingSafetyReferralWorkflow {...props} />
    </MemoryRouter>,
  );
}

describe('MunicipalBuildingSafetyReferralWorkflow UI', () => {
  it('renders single h1, non-impersonation disclaimer, emergency 112 notice, and 4 governance tiers', () => {
    renderWorkflow();
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(screen.getByText(/not a government service/i)).toBeTruthy();
    expect(screen.getAllByText(/112/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Four-Tier Authority Routing/i)).toBeTruthy();
    expect(screen.getAllByText(/Rule Version:/i).length).toBeGreaterThanOrEqual(5);
    expect(screen.getByText(/MBSR-2026\.12\.1/)).toBeTruthy();
  });

  it('updates guidance dynamically on decision-point changes (imminent, MH >30y, cantonment)', () => {
    renderWorkflow();

    fireEvent.change(screen.getByLabelText(/Observed Risk \/ Issue Type/i), {
      target: { value: 'imminent_hazard' },
    });
    expect(screen.getByText(/Immediate Life-Safety Precaution/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Approximate Building Age/i), {
      target: { value: 'over_30' },
    });
    expect(screen.getByText(/s\. 353B Context/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Notice \/ Structural Report Status/i), {
      target: { value: 'conflicting_reports' },
    });
    expect(screen.getByText(/Conflicting Structural Reports Flagged/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Local Body \/ Planning Area/i), {
      target: { value: 'cantonment_board' },
    });
    expect(screen.getByText(/Special Jurisdiction Note: Cantonment Board/i)).toBeTruthy();
    expect(
      screen.getByText(/Updated Local Body \/ Planning Area\. Jurisdiction guidance refreshed\./i),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Building \/ Occupancy Type/i), {
      target: { value: 'under_construction' },
    });
    expect(screen.getByText(/Under-Construction \/ Adjacent Excavation Check/i)).toBeTruthy();
  });

  it('surfaces point-of-use caveats, offline fallbacks, and accessible external-link metadata', () => {
    renderWorkflow({ initialStateCode: 'MH' });
    expect(screen.getByRole('main').getAttribute('tabindex')).toBe('-1');
    expect(screen.getAllByText(/Source note:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Offline fallback:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/BMC helpline 1916/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\(opens in new tab\)/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, End, Home)', () => {
    renderWorkflow();
    const tab1 = screen.getByRole('tab', { name: /1\. Guided Referral/i });
    const tab2 = screen.getByRole('tab', { name: /2\. Checklist & Privacy/i });
    const tab5 = screen.getByRole('tab', { name: /5\. Tracker & Feedback/i });

    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tab2, { key: 'End' });
    expect(tab5.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tab5, { key: 'Home' });
    expect(tab1.getAttribute('aria-selected')).toBe('true');
  });

  it('handles document checklist ticks, search empty state, and official sources filtering', () => {
    renderWorkflow({ initialTab: 'documents' });
    const checkbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);

    fireEvent.change(screen.getByLabelText(/Search checklist/i), {
      target: { value: 'zzz-nothing-here' },
    });
    expect(screen.getByText(/No checklist items match your current filter/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /4\. Official Sources/i }));
    expect(screen.getByText(/Official Source Registry & Freshness/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Data quality \/ freshness/i), {
      target: { value: 'unavailable' },
    });
    expect(screen.getByText(/e-NagarSewa UP/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search authority \/ state/i), {
      target: { value: 'zzz-no-source' },
    });
    expect(screen.getByText(/No official sources match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getByText(/MyBMC \(MCGM\) Portal/i)).toBeTruthy();
  });

  it('validates tracker entries, auto-redacts PII, masks references, previews exports, and clears data', () => {
    renderWorkflow({ initialTab: 'tracker' });

    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));
    expect(screen.getByText(/Enter a short non-personal label/i)).toBeTruthy();
    expect(
      screen.getByLabelText(/Short non-personal label/i).getAttribute('aria-invalid'),
    ).toBe('true');

    fireEvent.change(screen.getByLabelText(/Short non-personal label/i), {
      target: { value: 'West wall crack email test@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Optional reference code/i), {
      target: { value: 'MCD-2026-4321' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));

    expect(screen.getByText(/\[REDACTED-EMAIL\]/i)).toBeTruthy();
    expect(screen.getByText(/\*\*\*\*\*\*\*\*4321/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview JSON Export/i }));
    expect(screen.getByText(/"transmitted": false/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear Local Data/i }));
    expect(screen.getByText(/No local tracker notes saved yet/i)).toBeTruthy();
  });

  it('generates a local-only correction draft and blocks non-official URLs', () => {
    renderWorkflow({ initialTab: 'tracker' });
    fireEvent.change(screen.getByLabelText(/Suggested official HTTPS URL/i), {
      target: { value: 'https://untrusted.example.com/' },
    });
    fireEvent.change(screen.getByLabelText(/Describe discrepancy/i), {
      target: { value: 'Checking updated municipal building safety circular link.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Local Correction Draft/i }));
    expect(screen.getByText(/official government domain/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Suggested official HTTPS URL/i), {
      target: { value: 'https://portal.mcgm.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Describe discrepancy/i), {
      target: { value: 'Updated circular; contact 98765 43210 removed from draft.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Local Correction Draft/i }));
    expect(screen.getByText(/Auto-redacted sensitive fields in local draft: phone/i)).toBeTruthy();
    expect(screen.getByTestId('correction-draft-output').textContent).toContain(
      '"officiallyConfirmed": false',
    );
    expect(screen.getByTestId('correction-draft-output').textContent).toContain('[REDACTED-PHONE]');
    expect(screen.queryByText(/`transmitted: false`/)).toBeNull();

    // Changing any correction input clears the stale generated draft.
    fireEvent.change(screen.getByLabelText(/Describe discrepancy/i), {
      target: { value: 'Revised discrepancy note without phone number.' },
    });
    expect(screen.queryByTestId('correction-draft-output')).toBeNull();
  });

  it('supports Hindi toggle, loading, offline, and error/retry states', () => {
    const { unmount } = renderWorkflow({ initialLanguage: 'hi', simulateOffline: true });
    expect(screen.getByText(/नगरपालिका भवन सुरक्षा शिकायत/i)).toBeTruthy();
    expect(screen.getByText(/ऑफ़लाइन मोड सक्रिय/i)).toBeTruthy();
    unmount();

    const loadingRender = renderWorkflow({ simulateLoading: true });
    expect(screen.getByText(/Loading building safety workflow/i)).toBeTruthy();
    loadingRender.unmount();

    renderWorkflow({ simulateLoadError: true });
    expect(screen.getByText(/Unable to load building safety guidance/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(screen.getByText(/Four-Tier Authority Routing/i)).toBeTruthy();
  });
});