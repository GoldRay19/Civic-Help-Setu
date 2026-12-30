import { describe, expect, it } from 'vitest';
import { FACILITY_TYPES, OFFICIAL_SOURCES, RULES_FEES_DEADLINES } from './catalog.js';
import {
  addDaysIso,
  buildCorrectionReportDraft,
  buildEvidenceChecklist,
  buildFollowUpMilestones,
  buildRedactedJsonExport,
  buildRedactedTextExport,
  buildRulesMatrix,
  buildSafeCsvExport,
  createSafeIncidentEntry,
  daysBetweenIso,
  evaluateSourceStatus,
  filterOfficialSources,
  getScheduleICategories,
  resolveComplaintRoute,
  summarizeSourceHealth,
} from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';

describe('biomedicalWasteComplaintGuide engine (#7822)', () => {
  it('routes verified, outdated, conflicting, and incomplete jurisdictions transparently', () => {
    const mh = resolveComplaintRoute({ stateCode: 'MH', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(mh.primaryAuthority).toContain('Maharashtra Pollution Control Board');
    expect(mh.jurisdiction.effectiveStatus).toBe('verified');
    expect(mh.dataWarnings).toHaveLength(0);
    expect(mh.isLiveStatusAvailable).toBe(false);

    const dl = resolveComplaintRoute({ stateCode: 'DL', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(dl.jurisdiction.effectiveStatus).toBe('outdated');
    expect(dl.dataWarnings.some((w) => w.includes('[OUTDATED]'))).toBe(true);

    const up = resolveComplaintRoute({ stateCode: 'UP', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(up.jurisdiction.effectiveStatus).toBe('conflicting');
    expect(up.dataWarnings.some((w) => w.includes('[CONFLICT]'))).toBe(true);

    const other = resolveComplaintRoute({ stateCode: 'ZZ', referenceDate: DEFAULT_REFERENCE_DATE });
    expect(other.jurisdiction.stateCode).toBe('OTHER');
    expect(other.jurisdiction.effectiveStatus).toBe('incomplete');
    expect(other.dataWarnings.some((w) => w.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('flags urgent safety warnings and municipal containment based on incident and facility branching', () => {
    const sharps = resolveComplaintRoute({
      stateCode: 'KA',
      facilityTypeId: 'offsite_unknown_dump',
      incidentTypeId: 'sharps_injury_hazard',
    });
    expect(sharps.urgentSafetyWarning).toBe(true);
    expect(sharps.requiresMunicipalContainment).toBe(true);

    const overdueForm = resolveComplaintRoute({
      stateCode: 'TN',
      facilityTypeId: 'hospital_nursing_home',
      incidentTypeId: 'overdue_form_iv_report',
    });
    expect(overdueForm.urgentSafetyWarning).toBe(false);
    expect(overdueForm.requiresMunicipalContainment).toBe(false);
  });

  it('maps every healthcare facility category to the correct prescribed authority', () => {
    expect(FACILITY_TYPES.map((facility) => facility.id)).toEqual([
      'hospital_nursing_home',
      'clinic_lab_dispensary',
      'veterinary_blood_bank',
      'armed_forces_hcf',
      'cbwtf_operator',
      'offsite_unknown_dump',
    ]);

    for (const facility of FACILITY_TYPES) {
      const route = resolveComplaintRoute({
        stateCode: 'KA',
        facilityTypeId: facility.id,
        incidentTypeId: 'overdue_form_iv_report',
      });
      expect(route.facility.id).toBe(facility.id);
      expect(route.facility.primaryResponsibility).toBeTruthy();
      if (facility.authorityScope === 'dgafms') {
        expect(route.primaryAuthority).toContain('DGAFMS');
        expect(route.authorityPortalUrl).toBeNull();
        expect(route.linkedSources[0].id).toBe('src-cpcb-role-mapping');
      } else {
        expect(route.primaryAuthority).toContain('Karnataka State Pollution Control Board');
        expect(route.authorityPortalUrl).toBe('https://kspcb.karnataka.gov.in/');
      }
      expect(route.requiresMunicipalContainment).toBe(facility.id === 'offsite_unknown_dump');
    }
  });

  it('keeps overlapping health, municipal, and BMWM complaint roles distinct', () => {
    const facilityComplaint = resolveComplaintRoute({
      stateCode: 'MH',
      facilityTypeId: 'clinic_lab_dispensary',
      incidentTypeId: 'unauthorized_operation',
    });
    expect(facilityComplaint.primaryAuthority).toContain('Maharashtra Pollution Control Board');
    expect(facilityComplaint.overlappingAuthorities.map((item) => item.id)).toEqual([
      'health-department',
    ]);
    expect(facilityComplaint.overlappingAuthorities[0].source.id).toBe('src-cpcb-role-mapping');
    expect(facilityComplaint.overlappingAuthorities[0].role).toContain(
      'SPCB/PCC remains the BMWM prescribed authority',
    );

    const publicExposure = resolveComplaintRoute({
      stateCode: 'MH',
      facilityTypeId: 'offsite_unknown_dump',
      incidentTypeId: 'exposure_or_needlestick_injury',
    });
    expect(publicExposure.urgentSafetyWarning).toBe(true);
    expect(publicExposure.requiresHealthResponse).toBe(true);
    expect(publicExposure.requiresMunicipalContainment).toBe(true);
    expect(publicExposure.overlappingAuthorities.map((item) => item.id)).toEqual([
      'municipal-containment',
      'health-response',
    ]);
    expect(publicExposure.overlappingAuthorities[1].source.id).toBe(
      'src-dghs-exposure-guidance',
    );
    expect(publicExposure.incident.recommendedFirstAction).toContain(
      'Keep medical and patient identifiers out',
    );
  });

  it('promotes verified sources older than 180 days to outdated and counts health accurately', () => {
    const fresh = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2026-12-01' },
      '2026-12-29',
    );
    expect(fresh.effectiveStatus).toBe('verified');
    expect(fresh.isStale).toBe(false);

    const stale = evaluateSourceStatus(
      { freshnessState: 'verified', lastVerifiedAt: '2026-01-01' },
      '2026-12-29',
    );
    expect(stale.effectiveStatus).toBe('outdated');
    expect(stale.isStale).toBe(true);

    const unavailable = evaluateSourceStatus(
      { freshnessState: 'unavailable', lastVerifiedAt: '' },
      '2026-12-29',
    );
    expect(unavailable.effectiveStatus).toBe('unavailable');

    const health = summarizeSourceHealth(OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.illustrativeDemo).toBeGreaterThanOrEqual(1);
  });

  it('filters official sources by tier, status, and search query', () => {
    const outdated = filterOfficialSources({ status: 'outdated' });
    expect(outdated.every((s) => s.effectiveStatus === 'outdated')).toBe(true);

    const mpcb = filterOfficialSources({ tier: 'state', query: 'Maharashtra' });
    expect(mpcb.length).toBe(1);
    expect(mpcb[0].id).toBe('src-mpcb');

    const none = filterOfficialSources({ query: 'nonexistent-board-xyz' });
    expect(none).toHaveLength(0);
  });

  it('builds adaptive evidence checklists including patient-identity protection', () => {
    const sharpsList = buildEvidenceChecklist({
      incidentTypeId: 'sharps_injury_hazard',
      facilityTypeId: 'offsite_unknown_dump',
    });
    expect(sharpsList.some((i) => i.id === 'ev-patient-redaction')).toBe(true);
    expect(sharpsList.some((i) => i.id === 'ev-bag-color')).toBe(true);
    expect(sharpsList.some((i) => i.id === 'ev-smoke-wind-note')).toBe(false);

    const emissionList = buildEvidenceChecklist({
      incidentTypeId: 'emission_or_effluent_concern',
      facilityTypeId: 'cbwtf_operator',
    });
    expect(emissionList.some((i) => i.id === 'ev-smoke-wind-note')).toBe(true);
    expect(emissionList.some((i) => i.id === 'ev-no-manifest-leak')).toBe(true);
  });

  it('links every rule, fee, and deadline to an official source and exposes Schedule I', () => {
    const matrix = buildRulesMatrix(DEFAULT_REFERENCE_DATE);
    expect(matrix).toHaveLength(RULES_FEES_DEADLINES.length);
    for (const row of matrix) {
      expect(row.source).toBeTruthy();
      expect(row.jurisdiction).toBeTruthy();
      expect(row.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    const feeRow = matrix.find((r) => r.category === 'fee');
    expect(feeRow.effectiveStatus).toBe('incomplete');

    const categories = getScheduleICategories();
    expect(categories.map((c) => c.id)).toEqual(['yellow', 'red', 'white', 'blue']);
  });

  it('computes non-binding follow-up milestones and rejects invalid ISO dates', () => {
    expect(daysBetweenIso('2026-12-01', '2026-12-29')).toBe(28);
    expect(addDaysIso('2026-12-22', 7)).toBe('2026-12-29');
    expect(buildFollowUpMilestones('2026-02-30').valid).toBe(false);

    const result = buildFollowUpMilestones('2026-12-01');
    expect(result.valid).toBe(true);
    expect(result.milestones).toHaveLength(4);
    expect(result.milestones.every((m) => m.binding === false)).toBe(true);
    expect(result.disclaimer).toContain('Non-binding');
  });

  it('creates redacted safe entries, rejects invalid/upload inputs, and builds safe exports', () => {
    const invalid = createSafeIncidentEntry({
      maskedRef: '9876543210',
      stateCode: 'MH',
      incidentTypeId: 'mixing_municipal_garbage',
      facilityTypeId: 'offsite_unknown_dump',
      observedDate: '2026-12-22',
      shortSummary: 'Short',
      file: 'secret.pdf',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.some((e) => e.includes('uploads'))).toBe(true);

    const valid = createSafeIncidentEntry({
      maskedRef: 'BMW-MH-2026-014',
      stateCode: 'MH',
      incidentTypeId: 'mixing_municipal_garbage',
      facilityTypeId: 'offsite_unknown_dump',
      observedDate: '2026-12-22',
      followUpDate: '2026-12-29',
      shortSummary: '=SUM(A1) Yellow bag near gate Patient: John Doe UHID: HOSP-42',
      redactedNotes: 'Phone 9876543210 coords 19.07609, 72.87742',
    });
    expect(valid.valid).toBe(true);
    expect(valid.redactedCount).toBeGreaterThanOrEqual(3);
    expect(valid.entry.shortSummary).not.toContain('John Doe');
    expect(valid.entry.shortSummary).not.toContain('HOSP-42');
    expect(valid.entry.redactedNotes).not.toContain('9876543210');
    expect(valid.entry.officiallyConfirmed).toBe(false);

    const route = resolveComplaintRoute({ stateCode: 'MH' });
    const txt = buildRedactedTextExport({ entries: [valid.entry], route });
    expect(txt).toContain('NOT an official government filing');
    expect(txt).toContain('BMW-MH-2026-014');

    const json = JSON.parse(buildRedactedJsonExport([valid.entry]));
    expect(json.entries[0].officiallyConfirmed).toBe(false);

    const csv = buildSafeCsvExport([valid.entry]);
    expect(csv).toContain(`"'=SUM(A1)`);
  });

  it('builds local unsent correction drafts and blocks sensitive or non-official URLs', () => {
    const blocked = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      officialUrl: 'https://example.com/fake-spcb',
      summary: 'Contact 9876543210 about the broken portal link please.',
    });
    expect(blocked.valid).toBe(false);
    expect(blocked.errors.length).toBeGreaterThanOrEqual(2);

    const ok = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'NCT of Delhi',
      officialUrl: 'https://dpcc.delhi.gov.in/',
      summary: 'The DPCC BMWM complaint contact page URL moved to a new section.',
    });
    expect(ok.valid).toBe(true);
    expect(ok.draft.status).toBe('local_unsent_draft');
  });
});
