import { describe, expect, it } from 'vitest';
import { INITIAL_SOURCE_RECORDS, JURISDICTION_BOUNDARIES, SAMPLE_SCENARIO } from './catalog.js';
import {
  addSourceRecord,
  applySourceReview,
  buildCsvExport,
  buildJsonExport,
  buildPrintableSummary,
  computeChecklistProgress,
  detectSourceConflicts,
  detectSourceFlags,
  evaluateJurisdictionReadiness,
  evaluateSourceFreshness,
  getRolePermissions,
  publishSourceAmendment,
  updateDefectStatus,
  validateChronologyEvent,
  validateDefectNotice,
  validateEvidenceItem,
  validateSourceRecord,
} from './navigatorEngine.js';

const REF_DATE = '2026-12-29';

describe('navigatorEngine source freshness, flags, and change management', () => {
  it('classifies fresh, aging, stale, unknown, and future verification dates', () => {
    expect(evaluateSourceFreshness({ lastVerified: '2026-12-11' }, REF_DATE).state).toBe('fresh');
    expect(evaluateSourceFreshness({ lastVerified: '2026-09-10' }, REF_DATE).state).toBe('aging');
    expect(evaluateSourceFreshness({ lastVerified: '2025-05-10' }, REF_DATE).state).toBe('stale');
    expect(evaluateSourceFreshness({ lastVerified: '' }, REF_DATE).state).toBe('unknown');
    expect(evaluateSourceFreshness({ lastVerified: '2027-06-01' }, REF_DATE).state).toBe('invalid');
  });

  it('flags superseded, conflicting, incomplete, unavailable, stale, and synthetic records', () => {
    const legacy = INITIAL_SOURCE_RECORDS.find((s) => s.id === 'src-edaakhil-legacy');
    const legacyFlags = detectSourceFlags(legacy, INITIAL_SOURCE_RECORDS, REF_DATE);
    expect(legacyFlags).toContain('conflicting');
    expect(legacyFlags).toContain('superseded');

    const distExample = INITIAL_SOURCE_RECORDS.find((s) => s.id === 'src-district-registry-example');
    const distFlags = detectSourceFlags(distExample, INITIAL_SOURCE_RECORDS, REF_DATE);
    expect(distFlags).toContain('incomplete');
    expect(distFlags).toContain('unavailable');
    expect(distFlags).toContain('unverified');
    expect(distFlags).toContain('synthetic_example');

    const stateExample = INITIAL_SOURCE_RECORDS.find((s) => s.id === 'src-state-practice-example');
    expect(detectSourceFlags(stateExample, INITIAL_SOURCE_RECORDS, REF_DATE)).toContain('stale');

    expect(detectSourceConflicts(INITIAL_SOURCE_RECORDS).map((c) => c.id)).toContain('src-edaakhil-legacy');
  });

  it('validates new source records, blocks bad URLs/dates/PII, and detects duplicates', () => {
    const invalid = validateSourceRecord(
      {
        title: 'Hi',
        issuingAuthority: '',
        jurisdictionLevel: 'bogus',
        jurisdictionScope: '',
        sourceUrl: 'http://example.com',
        publishedDate: '2026-12-10',
        effectiveDate: '2026-12-01',
        lastVerified: '2027-05-01',
        reviewerNotes: 'Contact test@example.com',
      },
      INITIAL_SOURCE_RECORDS,
      { referenceDate: REF_DATE }
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.some((e) => e.includes('https://'))).toBe(true);
    expect(invalid.errors.some((e) => e.includes('Effective date'))).toBe(true);
    expect(invalid.errors.some((e) => e.includes('sensitive'))).toBe(true);

    const duplicate = validateSourceRecord(
      {
        title: 'e-Jagriti Unified Consumer Commission Platform',
        issuingAuthority: 'Department of Consumer Affairs, Government of India',
        jurisdictionLevel: 'national',
        jurisdictionScope: 'India (Online Filing & Case Information Portal)',
        sourceUrl: 'https://e-jagriti.gov.in/',
        lastVerified: '2026-12-20',
      },
      INITIAL_SOURCE_RECORDS,
      { referenceDate: REF_DATE }
    );
    expect(duplicate.valid).toBe(false);
    expect(duplicate.errors.some((e) => e.includes('duplicate'))).toBe(true);
  });

  it('enforces resident vs reviewer permissions and preserves amendment history', () => {
    expect(getRolePermissions('resident').canApproveOrFlagSources).toBe(false);
    expect(getRolePermissions('reviewer').canPublishAmendment).toBe(true);

    const denied = addSourceRecord(
      INITIAL_SOURCE_RECORDS,
      [],
      {
        title: 'Maharashtra SCDRC Filing Notice',
        issuingAuthority: 'Maharashtra SCDRC',
        jurisdictionLevel: 'state',
        jurisdictionScope: 'Maharashtra',
        sourceUrl: 'https://e-jagriti.gov.in/maharashtra',
        lastVerified: '2026-12-20',
      },
      { actorRole: 'resident', referenceDate: REF_DATE }
    );
    expect(denied.ok).toBe(false);

    const incompleteVerify = applySourceReview(
      INITIAL_SOURCE_RECORDS,
      [],
      'src-district-registry-example',
      'verify',
      { actorRole: 'reviewer', referenceDate: REF_DATE }
    );
    expect(incompleteVerify.ok).toBe(false);

    const staleVerify = applySourceReview(
      INITIAL_SOURCE_RECORDS,
      [],
      'src-state-practice-example',
      'verify',
      { actorRole: 'reviewer', referenceDate: REF_DATE }
    );
    expect(staleVerify.ok).toBe(false);

    const amended = publishSourceAmendment(
      INITIAL_SOURCE_RECORDS,
      [],
      'src-doca-rules-2021',
      {
        summary: 'Notified formatting clarification for online filing annexures.',
        effectiveDate: '2026-12-25',
      },
      { actorRole: 'reviewer', referenceDate: REF_DATE }
    );
    expect(amended.ok).toBe(true);
    expect(amended.record.version).toBe(4);
    expect(amended.record.verificationStatus).toBe('needs_review');
    expect(amended.record.versionHistory.length).toBe(5);
    expect(amended.auditLog[0].action).toBe('source_amended');
  });
});

describe('navigatorEngine jurisdiction separation, defects, and exports', () => {
  it('separates municipal & agency boundaries and reuses CPA 2019 pecuniary/fee/limitation math', () => {
    const municipal = evaluateJurisdictionReadiness({
      jurisdictionLevel: 'municipal',
      considerationInput: '50000',
      referenceDate: REF_DATE,
    });
    expect(municipal.canAdjudicate).toBe(false);
    expect(municipal.suggestedTier).toBeNull();

    const mismatch = evaluateJurisdictionReadiness({
      jurisdictionLevel: 'district',
      considerationInput: '6500000',
      filingDate: REF_DATE,
      causeDates: [{ date: '2024-01-10' }, { date: '2025-08-18' }],
      complainantDistrict: 'Alpha',
      causeDistrict: 'Beta',
      referenceDate: REF_DATE,
    });
    expect(mismatch.isOfficialDetermination).toBe(false);
    expect(mismatch.suggestedTier).toBe('state');
    expect(mismatch.checks.find((c) => c.id === 'pecuniary').level).toBe('check');
    expect(mismatch.checks.find((c) => c.id === 'territorial').level).toBe('check');
    expect(mismatch.checks.find((c) => c.id === 'limitation').level).toBe('gap');
    expect(mismatch.fee.fee).toBe(200000);
  });

  it('validates defect notices, blocks duplicates & sensitive values, and masks references', () => {
    const bad = validateDefectNotice(
      {
        category: 'fee',
        jurisdictionLevel: 'district',
        raisedOn: '2026-02-30',
        summary: 'OTP: 112233 fee issue',
      },
      []
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);

    const dup = validateDefectNotice(
      {
        category: SAMPLE_SCENARIO.defects[0].category,
        jurisdictionLevel: 'district',
        raisedOn: SAMPLE_SCENARIO.defects[0].raisedOn,
        filingRef: 'DCDRC/2026/004821',
        summary: SAMPLE_SCENARIO.defects[0].summary,
      },
      SAMPLE_SCENARIO.defects
    );
    expect(dup.valid).toBe(false);
    expect(dup.errors.some((e) => e.includes('already logged'))).toBe(true);

    const statusUpdate = updateDefectStatus(
      SAMPLE_SCENARIO.defects[0],
      'docs_ready',
      'Packet indexed locally',
      '2026-12-29T00:00:00Z'
    );
    expect(statusUpdate.ok).toBe(true);
    expect(statusUpdate.record.isOfficialStatus).toBe(false);
    expect(statusUpdate.record.statusHistory.length).toBe(3);
  });

  it('validates evidence items, chronology events, and computes required vs optional progress', () => {
    expect(validateEvidenceItem({ title: 'Tax invoice', dated: '2025-04-10' }, SAMPLE_SCENARIO.evidenceItems).valid).toBe(true);
    expect(validateEvidenceItem({ title: 'Tax invoice for appliance (Seller A)', dated: '2025-04-10' }, SAMPLE_SCENARIO.evidenceItems).valid).toBe(false);
    expect(validateChronologyEvent({ date: '2025-04-10', kind: 'purchase', summary: 'Purchased appliance from Seller A (invented example).' }, SAMPLE_SCENARIO.chronologyEvents).valid).toBe(false);

    const progress = computeChecklistProgress(JURISDICTION_BOUNDARIES.district.checklist, {
      'dist-1': true,
      'dist-3': true,
    });
    expect(progress.total).toBe(6);
    expect(progress.requiredTotal).toBe(4);
    expect(progress.requiredCompleted).toBe(2);
    expect(progress.optionalTotal).toBe(2);
  });

  it('builds redacted printable TXT, formula-safe CSV, and provenance-preserving JSON exports', () => {
    const state = {
      referenceDate: REF_DATE,
      jurisdictionLevel: 'district',
      stateName: 'Maharashtra',
      considerationInput: '48500',
      filingDate: REF_DATE,
      checkedItems: { 'dist-1': true },
      defects: [
        {
          id: 'd1',
          category: 'fee',
          jurisdictionLevel: 'district',
          raisedOn: '2026-12-22',
          filingRefMasked: '••••4821',
          status: 'noted',
          summary: '=HYPERLINK("https://evil.example") call 9876543210',
        },
      ],
      evidenceItems: SAMPLE_SCENARIO.evidenceItems,
      chronologyEvents: SAMPLE_SCENARIO.chronologyEvents,
      sources: INITIAL_SOURCE_RECORDS,
    };

    const txt = buildPrintableSummary(state);
    expect(txt).toContain('NOT OFFICIAL PORTAL STATUS');
    expect(txt).not.toContain('9876543210');

    const csv = buildCsvExport(state);
    expect(csv).toContain('"\'=HYPERLINK');
    expect(csv).not.toContain('9876543210');

    const json = JSON.parse(buildJsonExport(state));
    expect(json.isOfficialRecord).toBe(false);
    expect(json.userEnteredDefectNotices[0].isOfficialStatus).toBe(false);
    expect(json.userEnteredDefectNotices[0].summary).not.toContain('9876543210');
  });
});
