import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  SAMPLE_CITIZEN_REPORTS,
  SAMPLE_OFFICIAL_NOTICES,
} from './catalog.js';
import {
  buildCitizenReportFromDraft,
  buildCsvExport,
  buildDashboardSummary,
  buildJsonExport,
  buildPrintableSummary,
  buildWardAccountabilityMap,
  enrichNotices,
  evaluateSourceHealth,
  filterNotices,
  resolveJurisdictionContext,
} from './engine.js';
import {
  clearSavedState,
  createEmptySavedState,
  loadSavedState,
  saveStateIfConsented,
} from './storage.js';

describe('source health & notice enrichment', () => {
  it('flags verified, review_due_soon, stale, incomplete, conflicting, unavailable, and missing_date accurately', () => {
    const byId = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
    const ref = '2026-12-29';

    expect(evaluateSourceHealth(byId.get('src-national-cpgrams'), ref).status).toBe('verified');
    expect(evaluateSourceHealth(byId.get('src-djb-charter'), ref).status).toBe('review_due_soon');
    expect(evaluateSourceHealth(byId.get('src-djb-booking'), ref).status).toBe('stale');
    expect(evaluateSourceHealth(byId.get('src-bwssb-charter'), ref).status).toBe('incomplete');
    expect(evaluateSourceHealth(byId.get('src-edge-djb-conflict'), ref).status).toBe('conflicting');

    const unavail = evaluateSourceHealth(byId.get('src-edge-unavailable'), ref);
    expect(unavail.status).toBe('unavailable');
    expect(unavail.clickableUrl).toBeNull();
    expect(unavail.alertRequired).toBe(true);

    const undated = evaluateSourceHealth(byId.get('src-edge-missing-date'), ref);
    expect(undated.status).toBe('missing_date');
    expect(undated.alertRequired).toBe(true);
  });

  it('suppresses non-gov or insecure http URLs and flags future dates', () => {
    const badUrl = evaluateSourceHealth(
      {
        id: 'x',
        title: 'Bad URL',
        authority: 'Test',
        jurisdiction: 'Test',
        sourceUrl: 'http://insecure.gov.in/',
        lastVerifiedDate: '2026-12-20',
        dataStatus: 'verified',
      },
      '2026-12-29'
    );
    expect(badUrl.clickableUrl).toBeNull();
    expect(badUrl.status).toBe('unavailable');

    const future = evaluateSourceHealth(
      {
        id: 'y',
        title: 'Future',
        authority: 'Test',
        jurisdiction: 'Test',
        sourceUrl: 'https://pgportal.gov.in/',
        lastVerifiedDate: '2027-02-01',
        dataStatus: 'verified',
      },
      '2026-12-29'
    );
    expect(future.status).toBe('review_due_soon');
    expect(future.alertRequired).toBe(true);
  });

  it('detects active conflicts side-by-side, revision links, and read-time expiry', () => {
    const enriched = enrichNotices(SAMPLE_OFFICIAL_NOTICES, OFFICIAL_SOURCES, '2026-12-29');
    const conflictA = enriched.find((n) => n.id === 'NTC-DL-W79-001');
    const conflictB = enriched.find((n) => n.id === 'NTC-DL-W79-002');
    expect(conflictA.isConflict).toBe(true);
    expect(conflictB.isConflict).toBe(true);
    expect(conflictA.sourceHealth.status).toBe('conflicting');

    const revised = enriched.find((n) => n.id === 'NTC-DL-W78-002');
    expect(revised.supersedesNoticeTitle).toContain('Initial Window');

    // Move referenceDate forward so effectiveTo=2026-12-29 expires cleanly without phantom conflicts
    const later = enrichNotices(SAMPLE_OFFICIAL_NOTICES, OFFICIAL_SOURCES, '2027-01-02');
    const laterA = later.find((n) => n.id === 'NTC-DL-W79-001');
    expect(laterA.effectiveLifecycle).toBe('expired');
    expect(laterA.isConflict).toBe(false);
  });
});

describe('multi-state jurisdiction resolution & filtering', () => {
  it('resolves known states and gracefully falls back to other_state_ut for unlisted states', () => {
    const ka = resolveJurisdictionContext({ stateCode: 'KA' });
    expect(ka.isFallback).toBe(false);
    expect(ka.stateProfile.primaryAuthority).toContain('BWSSB');

    const fallback = resolveJurisdictionContext({
      stateCode: 'UNKNOWN_STATE',
      customDistrict: 'Example Town',
      customWard: 'East Standpost Ward',
      departmentTrack: 'rural_gp_jjm',
      serviceVariation: 'contamination_alert',
    });
    expect(fallback.isFallback).toBe(true);
    expect(fallback.resolvedDistrictName).toBe('Example Town');
    expect(fallback.resolvedWards[0].label).toBe('East Standpost Ward');
    expect(fallback.resolvedDepartment.id).toBe('rural_gp_jjm');
    expect(fallback.resolvedService.id).toBe('contamination_alert');
    expect(fallback.stateSources.length).toBeGreaterThan(0);
  });

  it('filters notices by category, lifecycle, conflicts, and search keyword', () => {
    const enriched = enrichNotices(SAMPLE_OFFICIAL_NOTICES, OFFICIAL_SOURCES, '2026-12-29');
    const conflicts = filterNotices(enriched, { lifecycleFilter: 'conflicts_only' });
    expect(conflicts.length).toBe(2);

    const tankerOnly = filterNotices(enriched, { category: 'tanker_deployment' });
    expect(tankerOnly.every((n) => n.category === 'tanker_deployment')).toBe(true);

    const empty = filterNotices(enriched, { searchText: 'nonexistent-xyz-token' });
    expect(empty).toEqual([]);
  });
});

describe('ward accountability map, drafts, exports & opt-in storage', () => {
  it('separates official and citizen layers, suppresses <5 counts, and never claims empty means safe', () => {
    const ctx = resolveJurisdictionContext({ stateCode: 'DL', district: 'Central Delhi' });
    const enriched = enrichNotices(SAMPLE_OFFICIAL_NOTICES, OFFICIAL_SOURCES, '2026-12-29');
    const cells = buildWardAccountabilityMap({
      wards: ctx.resolvedWards,
      stateCode: 'DL',
      districtName: 'Central Delhi',
      enrichedNotices: enriched,
      citizenReports: SAMPLE_CITIZEN_REPORTS,
    });

    const w78 = cells.find((c) => c.wardId === 'DL-W78');
    expect(w78.citizenLayer.rawCount).toBe(5);
    expect(w78.citizenLayer.suppressedSummary.suppressed).toBe(false);
    expect(w78.citizenLayer.verifiedOfficial).toBe(false);

    const w79 = cells.find((c) => c.wardId === 'DL-W79');
    expect(w79.officialLayer.hasConflict).toBe(true);
    expect(w79.citizenLayer.suppressedSummary.suppressed).toBe(true);
    expect(w79.citizenLayer.suppressedSummary.display).toContain('Fewer than 5');

    const w81 = cells.find((c) => c.wardId === 'DL-W81');
    expect(w81.officialLayer.activeCount).toBe(0);
    expect(w81.derivedLayer.statusNote).toContain('does NOT confirm normal piped supply');
  });

  it('creates scrubbed citizen reports with masked refs and blocks duplicates', () => {
    const created = buildCitizenReportFromDraft(
      {
        stateCode: 'DL',
        district: 'Central Delhi',
        wardId: 'DL-W81',
        wardLabel: 'Ward 81 - Chandni Chowk',
        reportType: 'missed_tanker',
        observedDate: '2026-12-28',
        complaintRef: 'DEMO-TK-5511',
        summary: 'Standpost dry; phone 9876543210 omitted after scrub check.',
      },
      SAMPLE_CITIZEN_REPORTS,
      '2026-12-29'
    );
    expect(created.ok).toBe(true);
    expect(created.report.layer).toBe('citizen_report');
    expect(created.report.verifiedOfficial).toBe(false);
    expect(created.report.maskedReference).toBe('[MASKED_REF:***5511]');
    expect(created.report.summary).not.toContain('9876543210');
    expect(created.report.redactionsApplied).toContain('phone');

    const dup = buildCitizenReportFromDraft(
      {
        stateCode: 'DL',
        district: 'Central Delhi',
        wardId: 'DL-W81',
        wardLabel: 'Ward 81 - Chandni Chowk',
        reportType: 'missed_tanker',
        observedDate: '2026-12-28',
        complaintRef: 'DEMO-TK-5511',
        summary: 'Different text but same ticket fingerprint should flag duplicate.',
      },
      [...SAMPLE_CITIZEN_REPORTS, created.report],
      '2026-12-29'
    );
    expect(dup.ok).toBe(false);
    expect(dup.duplicateOf).toBe(created.report.id);
  });

  it('exports privacy-safe JSON, formula-safe CSV, and printable summaries', () => {
    const ctx = resolveJurisdictionContext({ stateCode: 'DL', district: 'Central Delhi' });
    const enriched = enrichNotices(SAMPLE_OFFICIAL_NOTICES, OFFICIAL_SOURCES, '2026-12-29').filter(
      (n) => n.stateCode === 'DL'
    );
    const cells = buildWardAccountabilityMap({
      wards: ctx.resolvedWards,
      stateCode: 'DL',
      districtName: 'Central Delhi',
      enrichedNotices: enriched,
      citizenReports: SAMPLE_CITIZEN_REPORTS,
    });
    const summary = buildDashboardSummary({
      enrichedNotices: enriched,
      citizenReports: SAMPLE_CITIZEN_REPORTS.filter((r) => r.stateCode === 'DL'),
      sources: OFFICIAL_SOURCES,
      referenceDate: '2026-12-29',
    });

    const jsonDefault = JSON.parse(
      buildJsonExport({
        context: ctx,
        enrichedNotices: enriched,
        citizenReports: SAMPLE_CITIZEN_REPORTS,
        mapCells: cells,
        includeCitizenReports: false,
      })
    );
    expect(jsonDefault.citizenReports).toEqual([]);
    expect(jsonDefault.disclaimer).toContain('NOT a live government');

    const maliciousReport = {
      ...SAMPLE_CITIZEN_REPORTS[0],
      summary: '=HYPERLINK("http://evil.example","click")',
    };
    const csv = buildCsvExport({
      enrichedNotices: enriched,
      citizenReports: [maliciousReport],
      includeCitizenReports: true,
    });
    expect(csv).toContain('"\'=HYPERLINK');
    expect(csv).toContain('"citizen_report","false"');

    const printable = buildPrintableSummary({
      context: ctx,
      summary,
      enrichedNotices: [],
      referenceDate: '2026-12-29',
    });
    expect(printable).toContain('Missing notice does NOT confirm normal supply');
  });

  it('persists only after explicit opt-in consent and clears cleanly', () => {
    clearSavedState();
    const denied = saveStateIfConsented({
      consentGiven: false,
      localReports: [SAMPLE_CITIZEN_REPORTS[0]],
      checklistDoneIds: ['chk-ward-confirmation'],
    });
    expect(denied.persisted).toBe(false);
    expect(loadSavedState()).toEqual(createEmptySavedState());

    const allowed = saveStateIfConsented({
      consentGiven: true,
      localReports: [{ ...SAMPLE_CITIZEN_REPORTS[0], liveEtaMinutes: 12 }],
      checklistDoneIds: ['chk-ward-confirmation'],
    });
    expect(allowed.persisted).toBe(true);
    const loaded = loadSavedState();
    expect(loaded.consentGiven).toBe(true);
    expect(loaded.localReports[0].liveEtaMinutes).toBeUndefined();
    expect(loaded.checklistDoneIds).toEqual(['chk-ward-confirmation']);

    clearSavedState();
    expect(loadSavedState().consentGiven).toBe(false);
  });
});
