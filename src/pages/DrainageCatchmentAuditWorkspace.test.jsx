// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import DrainageCatchmentAuditWorkspace from './DrainageCatchmentAuditWorkspace.jsx';
import {
  CATCHMENT_RECORDS,
  INITIAL_AUDIT_LOG_SEED,
  INITIAL_BLOCKED_DRAIN_REPORTS,
  MAINTENANCE_PACKAGES,
  MEASUREMENT_BOOK_CHECKLIST,
  MONSOON_NOTICES,
  MUNICIPAL_JURISDICTIONS,
  OFFICIAL_SOURCES,
  buildAuditChain,
} from '../services/drainageCatchmentAuditService.js';

function buildPayload(overrides = {}) {
  return {
    jurisdictions: MUNICIPAL_JURISDICTIONS,
    sources: OFFICIAL_SOURCES,
    catchments: CATCHMENT_RECORDS,
    packages: MAINTENANCE_PACKAGES,
    notices: MONSOON_NOTICES,
    reports: INITIAL_BLOCKED_DRAIN_REPORTS,
    checklist: MEASUREMENT_BOOK_CHECKLIST,
    auditLog: buildAuditChain(INITIAL_AUDIT_LOG_SEED),
    ...overrides,
  };
}

describe('DrainageCatchmentAuditWorkspace integration tests', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('completes main discovery journey: multi-package rollups, revised quantities, editorial flags, and filter reset', async () => {
    render(<DrainageCatchmentAuditWorkspace referenceDate="2026-12-26" />);

    expect(
      await screen.findByRole('heading', {
        name: /Drainage Catchment Maintenance Contract & Desilting Measurement Audit/i,
      })
    ).toBeTruthy();

    // Unavailable source annexure banner shown explicitly rather than silently hiding issue
    expect(screen.getByText(/Unavailable source annexure:/i)).toBeTruthy();
    // Neutral non-accusatory framing
    expect(screen.getByText(/do NOT establish contractor default/i)).toBeTruthy();
    // Multi-package rollup + revised baseline visible
    expect(screen.getByText(/Multi-package \(2\)/i)).toBeTruthy();
    expect(screen.getByText(/original baseline: 3,800 m³/i)).toBeTruthy();
    expect(screen.getByText(/Flagged for editorial review \(/i)).toBeTruthy();

    // Schematic map exists with accessible label
    expect(
      screen.getByRole('img', { name: /Schematic drainage catchment map/i })
    ).toBeTruthy();

    // Filter to non-matching query -> empty result state + reset recovery
    const searchInput = screen.getByLabelText(/Search package, tender, work order/i);
    fireEvent.change(searchInput, { target: { value: 'NO-SUCH-TENDER-999' } });
    expect(screen.getByText(/No packages match the selected filters/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset all filters/i }));
    expect(screen.getByText(/SAMPLE-SWD-KW-2026-01/i)).toBeTruthy();
  });

  it('supports keyboard-only tab navigation and renders amended/superseded audit records', async () => {
    render(<DrainageCatchmentAuditWorkspace referenceDate="2026-12-26" />);
    const firstTab = await screen.findByRole('tab', { name: /Catchments & Packages/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Monsoon preparedness notices/i })).toBeTruthy();
    expect(screen.getByText(/Superseded Template/i)).toBeTruthy();

    const noticesTab = screen.getByRole('tab', { name: /Monsoon Notices/i });
    fireEvent.keyDown(noticesTab, { key: 'End' });
    expect(screen.getByRole('heading', { name: /Authoritative source registry/i })).toBeTruthy();
    expect(screen.getByText(/Verified intact/i)).toBeTruthy();
    expect(screen.getByText(/SOURCE_AMENDED/i)).toBeTruthy();
    expect(screen.getByText(/QUANTITY_REVISED/i)).toBeTruthy();
    expect(screen.getByText(/Pre-amendment reference/i)).toBeTruthy();
  });

  it('blocks PII in anonymous blocked-drain reports and groups duplicate segment+date submissions', async () => {
    render(<DrainageCatchmentAuditWorkspace referenceDate="2026-12-26" />);
    const reportsTab = await screen.findByRole('tab', { name: /Blocked Drain Reports/i });
    fireEvent.click(reportsTab);

    // Seeded duplicates already grouped (2 reports on 2026-12-19)
    expect(screen.getByText(/Grouped duplicates \(2 reports\)/i)).toBeTruthy();

    const locationInput = screen.getByLabelText(/Public landmark/i);
    const summaryInput = screen.getByLabelText(/Neutral observation summary/i);
    fireEvent.change(locationInput, { target: { value: 'Opposite east market gate' } });
    fireEvent.change(summaryInput, { target: { value: 'Call 9876543210 for silt buildup' } });
    fireEvent.click(screen.getByRole('button', { name: /Save anonymous observation/i }));

    expect(screen.getByText(/Personal or reporter-identifying data is not allowed/i)).toBeTruthy();

    // Now submit clean observation matching existing segment + date -> count increments to 3
    fireEvent.change(screen.getByLabelText(/Observed date/i), { target: { value: '2026-12-19' } });
    fireEvent.change(summaryInput, { target: { value: 'Additional silt visible beside culvert grating.' } });
    fireEvent.click(screen.getByRole('button', { name: /Save anonymous observation/i }));

    expect(screen.getByText(/Anonymous blocked-drain observation added/i)).toBeTruthy();
    expect(screen.getByText(/Grouped duplicates \(3 reports\)/i)).toBeTruthy();
  });

  it('handles failed source retrieval with error recovery and fallback snapshot', async () => {
    const failingFetcher = vi.fn().mockRejectedValueOnce(new Error('Network offline'));
    render(<DrainageCatchmentAuditWorkspace sourceFetcher={failingFetcher} referenceDate="2026-12-26" />);

    expect(await screen.findByText(/Unable to retrieve drainage catchment records/i)).toBeTruthy();
    expect(screen.getByText(/Network offline/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Load bundled illustrative snapshot/i }));
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Catchments & Packages/i })).toBeTruthy();
    });
  });

  it('surfaces stale-data warning and empty-data state explicitly', async () => {
    const staleFetcher = async () =>
      buildPayload({
        sources: [OFFICIAL_SOURCES.find((s) => s.id === 'src-bbmp-swd-portal')],
      });
    const { unmount } = render(
      <DrainageCatchmentAuditWorkspace sourceFetcher={staleFetcher} referenceDate="2026-12-26" />
    );
    expect(await screen.findByText(/Stale data warning:/i)).toBeTruthy();
    unmount();

    const emptyFetcher = async () =>
      buildPayload({
        catchments: [],
        packages: [],
      });
    render(<DrainageCatchmentAuditWorkspace sourceFetcher={emptyFetcher} referenceDate="2026-12-26" />);
    expect(await screen.findByText(/No catchment or package records published yet/i)).toBeTruthy();
  });

  it('tracks checklist progress and saves only when local storage consent is enabled', async () => {
    render(<DrainageCatchmentAuditWorkspace referenceDate="2026-12-26" />);
    const checklistTab = await screen.findByRole('tab', { name: /Measurement Checklist/i });
    fireEvent.click(checklistTab);

    const consentCheckbox = screen.getByLabelText(/Save non-identifying checklist progress/i);
    fireEvent.click(consentCheckbox);

    const firstItem = screen.getByLabelText(/Match package code, tender number, and work order number/i);
    fireEvent.click(firstItem);

    expect(screen.getByText(/Progress: 1 of 7 items reviewed/i)).toBeTruthy();
    expect(window.localStorage.getItem('chs_drainage_catchment_audit_v1')).toContain('chk-mb-header');
  });
});
