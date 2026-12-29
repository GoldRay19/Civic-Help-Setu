import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  REQUESTER_ROLES,
  SERVICE_GUIDES,
  SYNTHETIC_SAMPLE_SCENARIOS,
} from './catalog.js';
import {
  buildDraftObject,
  buildExportCsv,
  buildPrintableOutline,
  evaluateChecklistProgress,
  filterOfficialSources,
  getDistrictsForState,
  resolveGuidanceBundle,
} from './engine.js';

const REF_DATE = '2026-12-29';

describe('catalog integrity', () => {
  it('covers all 4 required service guides with expected fields and channels', () => {
    const ids = SERVICE_GUIDES.map((s) => s.id);
    expect(ids).toEqual([
      'discharge_summary',
      'investigation_report',
      'referral_note',
      'demographic_correction',
    ]);
    for (const guide of SERVICE_GUIDES) {
      expect(guide.authorizedChannels.length).toBeGreaterThanOrEqual(2);
      expect(guide.expectedFields.length).toBeGreaterThanOrEqual(5);
      expect(guide.steps.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('never assumes authorization for any requester role', () => {
    for (const role of REQUESTER_ROLES) {
      expect(role.assumesAuthority).toBe(false);
    }
  });

  it('ensures every non-demo official source uses verified HTTPS official URL and date', () => {
    const liveSources = OFFICIAL_SOURCES.filter((s) => !s.isHealthStateDemo);
    expect(liveSources.length).toBeGreaterThanOrEqual(15);
    for (const src of liveSources) {
      expect(src.canonicalUrl.startsWith('https://')).toBe(true);
      expect(src.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(src.jurisdiction.length).toBeGreaterThan(2);
    }
  });

  it('marks all sample scenarios synthetic and free of sensitive data', () => {
    for (const sample of SYNTHETIC_SAMPLE_SCENARIOS) {
      expect(sample.isSyntheticSample).toBe(true);
      const built = buildDraftObject(sample.draft, { referenceDate: REF_DATE });
      expect(built.ok).toBe(true);
      expect(built.draft.submittedToGovernment).toBe(false);
      expect(built.draft.containsClinicalRecords).toBe(false);
    }
  });
});

describe('resolveGuidanceBundle', () => {
  it('adapts state, district, tier, and grievance portals without hard-coding one locality', () => {
    const upBundle = resolveGuidanceBundle({
      serviceTypeId: 'discharge_summary',
      stateId: 'uttar_pradesh',
      districtId: 'up_lucknow_demo',
      facilityTierId: 'district_hospital',
      departmentId: 'general_inpatient',
      requesterRoleId: 'patient_self',
      referenceDate: REF_DATE,
    });
    expect(upBundle.state.id).toBe('uttar_pradesh');
    expect(upBundle.district.id).toBe('up_lucknow_demo');
    expect(upBundle.authoritySummary.districtIsSyntheticSample).toBe(true);
    const step4Ids = upBundle.grievanceLadder.find((g) => g.step === 4).sources.map((s) => s.id);
    expect(step4Ids).toContain('state-up-jansunwai');
    expect(step4Ids).not.toContain('state-rj-sampark');

    const fallbackBundle = resolveGuidanceBundle({
      serviceTypeId: 'referral_note',
      stateId: 'unlisted_state_id',
      districtId: 'unknown_district',
      facilityTierId: 'chc_phc',
      departmentId: 'emergency_trauma',
      requesterRoleId: 'authorized_representative',
      referenceDate: REF_DATE,
    });
    expect(fallbackBundle.state.id).toBe('other');
    expect(fallbackBundle.district.id).toBe('general_district');
    expect(fallbackBundle.disclaimers.assumesAuthority).toBe(false);
    expect(fallbackBundle.disclaimers.verifiesEligibility).toBe(false);
    expect(fallbackBundle.disclaimers.submitsApplications).toBe(false);
  });

  it('distinguishes clerical demographic errors from clinical opinions', () => {
    const clerical = resolveGuidanceBundle({
      serviceTypeId: 'demographic_correction',
      correctionFieldId: 'name_spelling',
      referenceDate: REF_DATE,
    });
    expect(clerical.demographicClassification.isClerical).toBe(true);

    const clinical = resolveGuidanceBundle({
      serviceTypeId: 'demographic_correction',
      correctionFieldId: 'clinical_opinion',
      referenceDate: REF_DATE,
    });
    expect(clinical.demographicClassification.isClerical).toBe(false);
    expect(clinical.demographicClassification.explanation).toContain('NOT demographic errors');
  });

  it('cascades districts with a general fallback for every state', () => {
    expect(getDistrictsForState('maharashtra').map((d) => d.id)).toContain('mh_pune_demo');
    expect(getDistrictsForState('other').map((d) => d.id)).toEqual(['general_district']);
  });
});

describe('filterOfficialSources (including stale/unavailable/conflicting/missing)', () => {
  it('filters demo stale, unavailable, conflicting, and missing provenance states', () => {
    expect(filterOfficialSources({ healthState: 'stale', referenceDate: REF_DATE }).length).toBeGreaterThanOrEqual(1);
    expect(filterOfficialSources({ healthState: 'unavailable', referenceDate: REF_DATE }).length).toBeGreaterThanOrEqual(1);
    expect(filterOfficialSources({ healthState: 'conflicting', referenceDate: REF_DATE }).length).toBeGreaterThanOrEqual(1);
    expect(filterOfficialSources({ healthState: 'missing_provenance', referenceDate: REF_DATE }).length).toBeGreaterThanOrEqual(1);
  });

  it('returns empty array when no source matches query and supports excluding demos', () => {
    expect(
      filterOfficialSources({ query: 'zzz-no-such-source-999', referenceDate: REF_DATE }),
    ).toEqual([]);
    const noDemos = filterOfficialSources({ includeDemos: false, referenceDate: REF_DATE });
    expect(noDemos.every((s) => !s.isHealthStateDemo)).toBe(true);
  });
});

describe('checklist, outline, and CSV export', () => {
  it('computes required remaining fields accurately', () => {
    const empty = evaluateChecklistProgress('discharge_summary', []);
    expect(empty.allRequiredChecked).toBe(false);
    expect(empty.checkedCount).toBe(0);

    const guide = SERVICE_GUIDES.find((s) => s.id === 'discharge_summary');
    const requiredIds = guide.expectedFields.filter((f) => f.required).map((f) => f.id);
    const done = evaluateChecklistProgress('discharge_summary', requiredIds);
    expect(done.allRequiredChecked).toBe(true);
  });

  it('generates redacted offline outlines and formula-safe CSV exports', () => {
    const outline = buildPrintableOutline(
      {
        serviceTypeId: 'discharge_summary',
        stateId: 'rajasthan',
        districtId: 'rj_jaipur_demo',
        referenceAlias: 'DEMO-1',
        localNote: 'Contact 9876543210, otp=1234',
      },
      { referenceDate: REF_DATE },
    );
    expect(outline).toContain('[FILL OFFLINE]');
    expect(outline).toContain('[LOCAL-REF-REDACTED]');
    expect(outline).not.toContain('9876543210');
    expect(outline).not.toContain('1234');
    expect(outline).toContain('NOT submitted to any government portal');

    const csv = buildExportCsv(
      [
        {
          id: '=FORMULA-ID',
          serviceTypeId: 'investigation_report',
          stateId: 'delhi',
          referenceAlias: '+RISK',
          eventDate: '2026-12-10',
          requestDate: '2026-12-12',
        },
      ],
      REF_DATE,
    );
    expect(csv).toContain(`"'=FORMULA-ID"`);
    expect(csv).toContain('official_source_url');
    expect(csv).toContain('last_verified_date');
    expect(csv).toContain('"false"');
    expect(csv).not.toContain('+RISK');
  });
});
