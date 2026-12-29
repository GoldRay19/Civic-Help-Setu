import { describe, expect, it } from 'vitest';
import {
  EMERGENCY_CHANNELS,
  FACILITY_RECORDS,
  REFERENCE_DATE,
  VACCINATION_CALENDAR_RECORDS,
} from './catalog.js';
import {
  buildDistrictsForState,
  buildFacilityFacets,
  buildMarkdownExport,
  buildReportsCsvExport,
  buildWorkspaceJsonExport,
  computeChecklistProgress,
  computeDirectoryStats,
  createIssueReportDraft,
  createReferenceEntry,
  evaluateRecordFreshness,
  filterFacilities,
  filterVaccinationCalendar,
} from './engine.js';

describe('freshness evaluation and edge cases (#6450)', () => {
  it('classifies fresh, review-due-soon, stale, future clock skew, unavailable, archived, broadcaster, and missing provenance', () => {
    const base = {
      sourceUrl: 'https://dahd.gov.in/',
      layer: 'official_public',
      lastVerifiedDate: '2026-12-25',
      reviewCadenceDays: 90,
      accessStatus: 'reachable',
    };

    expect(evaluateRecordFreshness(base, '2026-12-29').status).toBe('fresh');
    expect(
      evaluateRecordFreshness({ ...base, lastVerifiedDate: '2026-10-15' }, '2026-12-29').status,
    ).toBe('review_due_soon');
    expect(
      evaluateRecordFreshness({ ...base, lastVerifiedDate: '2026-08-01' }, '2026-12-29').status,
    ).toBe('stale');
    expect(
      evaluateRecordFreshness({ ...base, lastVerifiedDate: '2027-01-10' }, '2026-12-29').status,
    ).toBe('review_due_soon');
    expect(
      evaluateRecordFreshness({ ...base, accessStatus: 'unavailable' }, '2026-12-29').status,
    ).toBe('unavailable');
    expect(
      evaluateRecordFreshness({ ...base, layer: 'archived_official' }, '2026-12-29').status,
    ).toBe('archived');
    expect(
      evaluateRecordFreshness({ ...base, layer: 'broadcaster_report' }, '2026-12-29').status,
    ).toBe('broadcaster');
    expect(
      evaluateRecordFreshness({ ...base, sourceUrl: 'https://example.org/vet' }, '2026-12-29')
        .status,
    ).toBe('missing_provenance');
  });

  it('flags Surguja 2026-12-03 notice as stale past its 7-day review window and Kerala MVU as unavailable', () => {
    const surguja = VACCINATION_CALENDAR_RECORDS.find((r) => r.id === 'vax-notice-surguja-sakalo');
    const keralaMvu = FACILITY_RECORDS.find((r) => r.id === 'fac-kerala-mvu-1962');
    expect(evaluateRecordFreshness(surguja, REFERENCE_DATE).isStale).toBe(true);
    expect(evaluateRecordFreshness(keralaMvu, REFERENCE_DATE).isUnavailable).toBe(true);
  });
});

describe('multi-facet filtering and sorting (#6450)', () => {
  it('filters facilities by state, cascading district, species, service, query, and attentionOnly', () => {
    const facets = buildFacilityFacets(FACILITY_RECORDS);
    expect(facets.states).toEqual(
      expect.arrayContaining(['Delhi', 'Kerala', 'Maharashtra', 'Karnataka', 'Tamil Nadu']),
    );
    expect(buildDistrictsForState(FACILITY_RECORDS, 'Delhi')).toEqual(['Ghitorni', 'Tis Hazari']);

    const emergencyDelhi = filterFacilities(
      FACILITY_RECORDS,
      { state: 'Delhi', service: 'emergency_24x7', species: 'poultry_birds' },
      REFERENCE_DATE,
    );
    expect(emergencyDelhi.map((f) => f.id)).toEqual(['fac-delhi-tis-hazari-hospital']);

    const attentionOnly = filterFacilities(
      FACILITY_RECORDS,
      { attentionOnly: true },
      REFERENCE_DATE,
    );
    expect(attentionOnly.length).toBeGreaterThanOrEqual(3);
    expect(attentionOnly.every((f) => evaluateRecordFreshness(f, REFERENCE_DATE).needsAttention)).toBe(
      true,
    );

    const noMatches = filterFacilities(FACILITY_RECORDS, { query: 'nonexistent-xyz' }, REFERENCE_DATE);
    expect(noMatches).toEqual([]);
  });

  it('sorts facilities deterministically', () => {
    const byOldest = filterFacilities(FACILITY_RECORDS, { sortBy: 'verified_asc' }, REFERENCE_DATE);
    expect(byOldest[0].id).toBe('fac-kerala-kollam-roster-2020');

    const byName = filterFacilities(FACILITY_RECORDS, { sortBy: 'name_asc' }, REFERENCE_DATE);
    expect(byName[0].name.localeCompare(byName[1].name)).toBeLessThanOrEqual(0);
  });

  it('filters vaccination calendar by species, state (preserving National), seasonWindow, and driveStatus', () => {
    const preMonsoonCattle = filterVaccinationCalendar(
      VACCINATION_CALENDAR_RECORDS,
      { species: 'cattle_buffalo', seasonWindow: 'pre_monsoon' },
      REFERENCE_DATE,
    );
    expect(preMonsoonCattle.map((d) => d.programmeCode).sort()).toEqual(['LHDCP-BQ', 'LHDCP-HS']);

    const mhVisible = filterVaccinationCalendar(
      VACCINATION_CALENDAR_RECORDS,
      { state: 'Maharashtra' },
      REFERENCE_DATE,
    );
    expect(mhVisible.some((d) => d.state === 'Maharashtra')).toBe(true);
    expect(mhVisible.some((d) => d.state === 'National')).toBe(true);
    expect(mhVisible.some((d) => d.state === 'Kerala')).toBe(false);

    const poultryNotices = filterVaccinationCalendar(
      VACCINATION_CALENDAR_RECORDS,
      { species: 'poultry_birds', driveStatus: 'official_notice' },
      REFERENCE_DATE,
    );
    expect(poultryNotices).toHaveLength(1);
    expect(poultryNotices[0].id).toBe('vax-notice-surguja-sakalo');
  });

  it('computes stats and checklist progress accurately', () => {
    const stats = computeDirectoryStats(
      FACILITY_RECORDS,
      VACCINATION_CALENDAR_RECORDS,
      EMERGENCY_CHANNELS,
      REFERENCE_DATE,
    );
    expect(stats.facilityCount).toBe(FACILITY_RECORDS.length);
    expect(stats.driveCount).toBe(VACCINATION_CALENDAR_RECORDS.length);
    expect(stats.emergencyCount).toBe(EMERGENCY_CHANNELS.length);
    expect(stats.unavailableCount).toBeGreaterThanOrEqual(4);
    expect(stats.staleCount).toBeGreaterThanOrEqual(2);

    const progress = computeChecklistProgress(['chk-authority-confirmed', 'unknown-id']);
    expect(progress.completed).toBe(1);
    expect(progress.percent).toBeGreaterThan(0);
  });
});

describe('draft creation, masking, and privacy-safe exports (#6450)', () => {
  it('redacts sensitive data inside report drafts and reference entries and never claims submission', () => {
    const draft = createIssueReportDraft({
      targetId: 'fac-kerala-kollam-roster-2020',
      targetTitle: 'Kollam Roster',
      targetSourceUrl: 'https://ahd.kerala.gov.in/images/pdf/profile_2020.pdf#page=72',
      issueCategory: 'digital_accessibility',
      accessibilityBarrier: 'scanned_pdf_untagged',
      observedDate: '2026-12-29',
      summary: 'Scanned PDF unreadable; contact 9876543210 or test@example.test',
      referenceNote: 'AHD/REF/2026-1234',
    });
    expect(draft.submittedToGovernment).toBe(false);
    expect(draft.submissionStatus).toBe('draft_local_only');
    expect(draft.redactedCount).toBe(2);
    expect(draft.summary).not.toContain('9876543210');
    expect(draft.summary).not.toContain('test@example.test');
    expect(draft.referenceMasked).toBe('AHD/***/***234');

    const ref = createReferenceEntry({
      referenceCode: 'OPD/2026/98765',
      officeName: 'District Vet Office',
      recordedDate: '2026-12-29',
      note: 'otp: 123456',
    });
    expect(ref.referenceMasked).toBe('OPD/***/***765');
    expect(ref.note).not.toContain('123456');
    expect(ref.redactionCount).toBe(1);
  });

  it('builds Markdown, formula-safe CSV, and segregated JSON exports', () => {
    const draft = createIssueReportDraft({
      targetId: 'fac-delhi-tis-hazari-hospital',
      targetTitle: '=EVIL()',
      targetSourceUrl: 'https://development.delhi.gov.in/',
      issueCategory: 'wrong_hours',
      accessibilityBarrier: 'missing_signage',
      observedDate: '2026-12-29',
      summary: 'Hours board missing at entrance gate.',
    });

    const csv = buildReportsCsvExport([draft]);
    expect(csv).toContain('"\'=EVIL()"');
    expect(csv).toContain('DRAFT_LOCAL_ONLY_NOT_SUBMITTED');

    const md = buildMarkdownExport({
      selectedFacility: FACILITY_RECORDS[0],
      savedDriveIds: ['vax-fmd-nadcp'],
      drives: VACCINATION_CALENDAR_RECORDS,
      completedChecklistIds: ['chk-authority-confirmed'],
      reports: [draft],
      references: [],
      referenceDate: REFERENCE_DATE,
    });
    expect(md).toContain('Foot and Mouth Disease (FMD)');
    expect(md).toContain('No government application or report was submitted.');

    const parsedJson = JSON.parse(
      buildWorkspaceJsonExport({
        savedDriveIds: ['vax-fmd-nadcp'],
        completedChecklistIds: ['chk-authority-confirmed'],
        reports: [draft],
        references: [],
        referenceDate: REFERENCE_DATE,
      }),
    );
    expect(parsedJson.submittedToGovernment).toBe(false);
    expect(parsedJson.dataLayer).toBe('local_user_workspace_not_official');
  });
});
