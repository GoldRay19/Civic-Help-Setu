import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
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
  WORKSPACE_STATES,
  appendAuditEntry,
  buildAuditChain,
  createAnonymousBlockedDrainReport,
  filterMaintenancePackages,
  groupBlockedDrainReports,
  loadDrainageWorkspaceData,
  summarizeCatchmentPackages,
  verifyAuditChain,
} from '../services/drainageCatchmentAuditService.js';

describe('DrainageCatchmentAuditWorkspace SSR & integration flow (Node runtime)', () => {
  it('renders accessible semantic structure, skip link, neutrality notice, and loading state on initial SSR pass', () => {
    const html = renderToStaticMarkup(<DrainageCatchmentAuditWorkspace referenceDate="2026-12-26" />);
    expect(html).toContain('Skip to drainage workspace content');
    expect(html).toContain('<h1');
    expect(html).toContain('Drainage Catchment Maintenance Contract');
    expect(html).toContain('Editorial review standard:');
    expect(html).toContain('do NOT establish contractor default');
    expect(html).toContain('Data provenance:');
    expect(html).toContain('Loading drainage catchment records');
  });

  it('exercises the full end-to-end data journey: failed source retrieval, fallback, multi-package rollup, amended/superseded audit chain, and anonymous duplicate grouping', async () => {
    // 1. Failed source retrieval
    const failed = await loadDrainageWorkspaceData({
      fetcher: async () => {
        throw new Error('Upstream municipal feed unreachable');
      },
    });
    expect(failed.state).toBe(WORKSPACE_STATES.ERROR);
    expect(failed.recoveryGuidance).toContain('Retry');

    // 2. Fallback bundled dataset reveals unavailable annexure explicitly
    const loaded = await loadDrainageWorkspaceData({ referenceDate: '2026-12-26' });
    expect(loaded.state).toBe(WORKSPACE_STATES.UNAVAILABLE);
    expect(loaded.data.sources.some((s) => s.sourceStatus === 'superseded')).toBe(true);
    expect(loaded.data.sources.some((s) => s.sourceStatus === 'amended')).toBe(true);

    // 3. Multi-package catchment with revised quantity stays unit-safe
    const rollup = summarizeCatchmentPackages('cat-bmc-k-west', loaded.data.packages);
    expect(rollup.isMultiPackage).toBe(true);
    expect(rollup.revisedPackageCount).toBe(1);
    expect(rollup.unitTotals[0].plannedTotal).toBe(5150);
    expect(rollup.unitTotals[0].certifiedTotal).toBe(4050);

    // 4. Filter finds revised packages with provenance and neutral flags
    const revised = filterMaintenancePackages({
      packages: loaded.data.packages,
      catchments: loaded.data.catchments,
      sources: loaded.data.sources,
      filters: { onlyRevised: true },
      referenceDate: '2026-12-26',
    });
    expect(revised.map((p) => p.id)).toEqual(['pkg-bmc-kw-2026-01', 'pkg-pmc-sw-2026-01']);

    // 5. Submit anonymous report and verify duplicate grouping increments
    const reportRes = createAnonymousBlockedDrainReport({
      jurisdictionId: 'MH-BMC',
      ward: 'Ward K-West',
      catchmentId: 'cat-bmc-k-west',
      drainId: 'drn-bmc-kw-02',
      drainSegmentLabel: 'Lateral Roadside Drain Segment B (Sample)',
      observedDate: '2026-12-19',
      blockageType: 'silt_buildup',
      severity: 'high',
      textLocationDescription: 'East service road near culvert grating',
      observationSummary: 'Additional silt buildup observed around stormwater inlet.',
    });
    expect(reportRes.ok).toBe(true);
    const grouped = groupBlockedDrainReports([reportRes.report, ...INITIAL_BLOCKED_DRAIN_REPORTS]);
    const targetGroup = grouped.find((g) => g.observedDate === '2026-12-19');
    expect(targetGroup.reportCount).toBe(3);
    expect(targetGroup.isDuplicateGroup).toBe(true);

    // 6. Amend & verify hash-chained audit trail
    const initialChain = buildAuditChain(INITIAL_AUDIT_LOG_SEED);
    const updatedChain = appendAuditEntry(initialChain, {
      entityType: 'package',
      entityId: 'pkg-bmc-kw-2026-02',
      action: 'SOURCE_SUPERSEDED',
      previousValue: 'v1.0',
      newValue: 'v1.1',
      reason: 'Amended schedule annexure verified.',
      sourceUrl: 'https://portal.mcgm.gov.in/',
      effectiveDate: '2026-12-26',
    });
    expect(verifyAuditChain(updatedChain).valid).toBe(true);

    // 7. Sanity check payload fixtures
    expect(MUNICIPAL_JURISDICTIONS.length).toBeGreaterThanOrEqual(4);
    expect(CATCHMENT_RECORDS.length).toBeGreaterThanOrEqual(4);
    expect(MAINTENANCE_PACKAGES.length).toBeGreaterThanOrEqual(5);
    expect(MONSOON_NOTICES.length).toBeGreaterThanOrEqual(3);
    expect(MEASUREMENT_BOOK_CHECKLIST.length).toBeGreaterThanOrEqual(7);
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(6);
  });
});
