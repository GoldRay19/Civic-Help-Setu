import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  ILLUSTRATIVE_SAMPLE_DISCLOSURES,
} from './catalog.js';
import {
  buildAuthorityRoutingPlan,
  buildCsvExport,
  buildDocumentTimeline,
  buildJsonExport,
  buildTextSummary,
  evaluateSourceFreshness,
  filterFacilityDisclosures,
  summarizeFacilityDisclosure,
  validateReferenceEntry,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('classifies verified, aging, stale, unavailable, conflicting, incomplete, and historical states', () => {
    expect(
      evaluateSourceFreshness({ lastVerifiedDate: '2026-12-20', sourceStatus: 'verified' }, DEFAULT_REFERENCE_DATE).state
    ).toBe('verified');

    expect(
      evaluateSourceFreshness({ lastVerifiedDate: '2026-09-20', sourceStatus: 'verified' }, DEFAULT_REFERENCE_DATE).state
    ).toBe('aging');

    const stale = evaluateSourceFreshness(
      { lastVerifiedDate: '2026-04-10', sourceStatus: 'verified' },
      DEFAULT_REFERENCE_DATE
    );
    expect(stale.state).toBe('stale');
    expect(stale.requiresWarning).toBe(true);

    expect(
      evaluateSourceFreshness({ lastVerifiedDate: '2026-05-02', sourceStatus: 'unavailable' }, DEFAULT_REFERENCE_DATE).state
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness({ lastVerifiedDate: '2026-12-12', sourceStatus: 'conflicting' }, DEFAULT_REFERENCE_DATE).state
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness({ lastVerifiedDate: null, sourceStatus: 'incomplete' }, DEFAULT_REFERENCE_DATE).state
    ).toBe('incomplete');

    expect(
      evaluateSourceFreshness({ lastVerifiedDate: '2026-12-25', sourceStatus: 'historical' }, DEFAULT_REFERENCE_DATE).state
    ).toBe('historical');
  });
});

describe('summarizeFacilityDisclosure neutrality', () => {
  it('counts records and flags without emitting unsupported compliance verdicts', () => {
    for (const facility of ILLUSTRATIVE_SAMPLE_DISCLOSURES) {
      const summary = summarizeFacilityDisclosure(facility, DEFAULT_REFERENCE_DATE);
      expect(summary.total).toBe(facility.records.length);
      expect(summary.neutralSummaryText).toContain('No compliance verdict is assigned');
      expect(summary.neutralSummaryText.toLowerCase()).not.toMatch(
        /\b(is compliant|non-compliant|violating|illegal)\b/
      );
    }
  });
});

describe('filterFacilityDisclosures', () => {
  it('filters by state, district, fuel type, record category, source health, and query', () => {
    expect(
      filterFacilityDisclosures(ILLUSTRATIVE_SAMPLE_DISCLOSURES, { stateId: 'MH' })
    ).toHaveLength(1);
    expect(
      filterFacilityDisclosures(ILLUSTRATIVE_SAMPLE_DISCLOSURES, { fuelType: 'png_cng' })
    ).toHaveLength(1);
    expect(
      filterFacilityDisclosures(ILLUSTRATIVE_SAMPLE_DISCLOSURES, {
        sourceHealth: 'unavailable',
      })
    ).toHaveLength(1);
    expect(
      filterFacilityDisclosures(ILLUSTRATIVE_SAMPLE_DISCLOSURES, {
        category: 'corrective_notice',
      })
    ).toHaveLength(3);
    expect(
      filterFacilityDisclosures(ILLUSTRATIVE_SAMPLE_DISCLOSURES, {
        query: 'scrubber',
      })
    ).toHaveLength(1);
    expect(
      filterFacilityDisclosures(ILLUSTRATIVE_SAMPLE_DISCLOSURES, {
        query: 'nonexistent-term-xyz',
      })
    ).toHaveLength(0);
  });
});

describe('buildDocumentTimeline', () => {
  it('orders dated documents descending and keeps unpublished entries last', () => {
    const timeline = buildDocumentTimeline(ILLUSTRATIVE_SAMPLE_DISCLOSURES, DEFAULT_REFERENCE_DATE);
    expect(timeline.length).toBeGreaterThan(5);
    expect(timeline[0].sortKey).toBeGreaterThanOrEqual(timeline[timeline.length - 1].sortKey);
    const superseded = timeline.find((i) => i.lifecycleStatus === 'superseded');
    expect(superseded).toBeTruthy();
    expect(superseded.supersededById).toBe('rec-mh-perm-v2');
  });
});

describe('buildAuthorityRoutingPlan', () => {
  it('returns jurisdiction-specific authority, regional body for Delhi/NCR, and stale warning for UP', () => {
    const delhi = buildAuthorityRoutingPlan('DL', 'Central Delhi', DEFAULT_REFERENCE_DATE);
    expect(delhi.profile.pollutionAuthority).toContain('DPCC');
    expect(delhi.regionalBody?.name).toContain('CAQM');
    expect(delhi.urlCheck.valid).toBe(true);

    const up = buildAuthorityRoutingPlan('UP', 'Varanasi', DEFAULT_REFERENCE_DATE);
    expect(up.freshness.state).toBe('stale');
    expect(up.freshness.requiresWarning).toBe(true);

    const fallback = buildAuthorityRoutingPlan('ZZ', '', DEFAULT_REFERENCE_DATE);
    expect(fallback.profile.id).toBe('OTHER');
    expect(fallback.profile.pollutionPortalUrl).toBe('https://cpcb.gov.in/spcbs-pccs');
  });
});

describe('validateReferenceEntry and exports', () => {
  it('validates, redacts PII, rejects future dates, and blocks duplicates', () => {
    const valid = validateReferenceEntry(
      {
        facilityId: 'sample-mh-pune-electric',
        facilityName: 'Sample Ward 14 Electric Crematorium',
        stateId: 'MH',
        maskedReference: 'mpcb-****-901',
        category: 'monitoring_record',
        checkedDate: '2026-12-20',
        sourceUrl: 'https://www.mpcb.gov.in/',
        note: 'Checked board page; complainant: Amit Shah phone 9876543210',
      },
      [],
      DEFAULT_REFERENCE_DATE
    );

    expect(valid.valid).toBe(true);
    expect(valid.warnings.length).toBeGreaterThan(0);
    expect(valid.entry.maskedReference).toBe('MPCB-****-901');
    expect(valid.entry.officiallyConfirmed).toBe(false);
    expect(valid.entry.provenance).toBe('user_entered');
    expect(valid.entry.note).toContain('[REDACTED-NAME]');
    expect(valid.entry.note).toContain('[REDACTED-PHONE]');

    const duplicate = validateReferenceEntry(
      {
        facilityName: 'Sample Ward 14 Electric Crematorium',
        maskedReference: 'MPCB-****-901',
        category: 'monitoring_record',
        checkedDate: '2026-12-20',
      },
      [valid.entry],
      DEFAULT_REFERENCE_DATE
    );
    expect(duplicate.valid).toBe(false);
    expect(duplicate.errors[0]).toMatch(/already exists/i);

    const future = validateReferenceEntry(
      {
        facilityName: 'Sample Site',
        maskedReference: 'MPCB-****-902',
        category: 'monitoring_record',
        checkedDate: '2027-01-15',
      },
      [],
      DEFAULT_REFERENCE_DATE
    );
    expect(future.valid).toBe(false);
    expect(future.errors[0]).toMatch(/future/i);

    const badUrl = validateReferenceEntry(
      {
        facilityName: 'Sample Site',
        maskedReference: 'MPCB-****-903',
        category: 'monitoring_record',
        checkedDate: '2026-12-20',
        sourceUrl: 'http://insecure.example.com/',
      },
      [],
      DEFAULT_REFERENCE_DATE
    );
    expect(badUrl.valid).toBe(false);
  });

  it('produces JSON, formula-safe CSV, and TXT exports with non-verdict disclaimer', () => {
    const sample = [
      {
        facilityName: '=EVIL()',
        stateId: 'MH',
        maskedReference: 'MPCB-****-404',
        category: 'corrective_notice',
        checkedDate: '2026-12-18',
        sourceUrl: 'https://www.mpcb.gov.in/',
        note: 'Verified PDF exists',
        provenance: 'user_entered',
      },
    ];
    const json = JSON.parse(buildJsonExport(sample, DEFAULT_REFERENCE_DATE));
    expect(json.disclaimer).toContain('does NOT certify compliance');
    expect(json.entries[0].officiallyConfirmed).toBe(false);

    const csv = buildCsvExport(sample);
    expect(csv).toContain(`"'=EVIL()"`);

    const txt = buildTextSummary(sample, DEFAULT_REFERENCE_DATE);
    expect(txt).toContain('not officially confirmed');
    expect(txt).toContain('MPCB-****-404');
  });
});
