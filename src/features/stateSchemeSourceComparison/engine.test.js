import { describe, expect, it } from 'vitest';
import {
  SCHEME_CATALOG,
  buildComparisonMatrix,
  buildPlainTextComparisonSummary,
  buildSchemeChangeLog,
  daysBetweenIso,
  detectSensitiveData,
  evaluateSourceRecord,
  isOfficialGovUrl,
  isValidIsoDate,
  redactSensitiveText,
  validateCatalog,
  validateDraftUpdate,
} from './index.js';

const REF_DATE = '2026-12-30';

describe('stateSchemeSourceComparison schema & validators (#7898)', () => {
  it('validates real calendar ISO dates and rejects impossible or malformed dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate('2026-12-30T00:00:00Z')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('allows only HTTPS official Indian government domains', () => {
    expect(isOfficialGovUrl('https://ladakibahin.maharashtra.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('https://sevasindhugs.karnataka.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('https://sansad.in/')).toBe(true);
    expect(isOfficialGovUrl('http://kmut.tn.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://gov.in.evil.example/')).toBe(false);
    expect(isOfficialGovUrl('https://example.com/scheme')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@ladakibahin.maharashtra.gov.in/')).toBe(false);
  });

  it('detects and redacts sensitive personal data and forbidden keys', () => {
    const detected = detectSensitiveData({
      aadhaar: '1234',
      note: 'Call 9876543210 or mail test@example.com, Aadhaar 1234 5678 9012, otp=4455',
    });
    expect(detected.hasSensitive).toBe(true);
    const types = detected.findings.map((f) => f.type);
    expect(types).toContain('forbidden_field');
    expect(types).toContain('phone_in');
    expect(types).toContain('email');
    expect(types).toContain('aadhaar_like');
    expect(types).toContain('secret_keyword');

    const redacted = redactSensitiveText('Contact 9876543210 / test@example.com / ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).toContain('[REDACTED]');
  });

  it('validates local draft updates and blocks unofficial links, future dates, and PII', () => {
    const valid = validateDraftUpdate(
      {
        schemeId: 'mh-majhi-ladki-bahin',
        criterionId: 'age',
        sourceTitle: 'Maharashtra WCD portal update',
        sourceUrl: 'https://ladakibahin.maharashtra.gov.in/',
        revisionDate: '2026-12-15',
        note: 'Portal summary notes upper age bracket confirmation is pending review.',
      },
      REF_DATE,
    );
    expect(valid.valid).toBe(true);

    const bad = validateDraftUpdate(
      {
        schemeId: '',
        criterionId: 'invalid',
        sourceTitle: 'ab',
        sourceUrl: 'https://unofficial-blog.example/scheme',
        revisionDate: '2027-01-15',
        note: 'Aadhaar 1234 5678 9012',
      },
      REF_DATE,
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.schemeId).toBeTruthy();
    expect(bad.errors.criterionId).toBeTruthy();
    expect(bad.errors.sourceTitle).toBeTruthy();
    expect(bad.errors.sourceUrl).toContain('.gov.in');
    expect(bad.errors.revisionDate).toContain('cannot be after');
    expect(bad.errors.privacy).toContain('Aadhaar');

    const xss = validateDraftUpdate(
      {
        schemeId: 'ka-gruha-lakshmi',
        criterionId: 'age',
        sourceTitle: 'Safe title',
        sourceUrl: 'javascript:alert(1)',
        revisionDate: '2026-02-30',
        note: 'Enough text here to pass length check.',
      },
      REF_DATE,
    );
    expect(xss.valid).toBe(false);
    expect(xss.errors.sourceUrl).toContain('https://');
    expect(xss.errors.revisionDate).toContain('valid calendar date');
  });
});

describe('stateSchemeSourceComparison engine & guardrails (#7898)', () => {
  it('ensures every seed scheme URL is either null (unavailable) or HTTPS official gov domain', () => {
    for (const scheme of SCHEME_CATALOG) {
      expect(scheme.jurisdictionLabel).toContain('State scheme');
      for (const source of scheme.sources) {
        if (source.url === null) {
          expect(source.status).toBe('unavailable');
        } else {
          expect(isOfficialGovUrl(source.url), `${scheme.id}/${source.id}: ${source.url}`).toBe(true);
        }
      }
    }
  });

  it('computes calendar day gaps and flags stale, missing, unsafe, future, and non-official sources', () => {
    expect(daysBetweenIso('2025-09-15', '2026-12-30')).toBe(471);
    expect(daysBetweenIso('2026-02-30', '2026-12-30')).toBeNull();

    const stale = evaluateSourceRecord(
      {
        id: 's1',
        title: 'Old official portal check',
        authority: 'State Dept',
        jurisdictionLabel: 'State · State scheme',
        url: 'https://kmut.tn.gov.in/',
        lastVerifiedAt: '2025-09-15',
        status: 'verified',
      },
      { referenceDate: REF_DATE, staleThresholdDays: 180 },
    );
    expect(stale.effectiveStatus).toBe('stale');
    expect(stale.needsConfirmation).toBe(true);

    const missing = evaluateSourceRecord(
      {
        id: 's2',
        title: 'Missing link',
        authority: 'State Dept',
        jurisdictionLabel: 'State · State scheme',
        url: '',
        lastVerifiedAt: null,
        status: 'verified',
      },
      { referenceDate: REF_DATE },
    );
    expect(missing.effectiveStatus).toBe('missing');
    expect(missing.displayUrl).toBeNull();

    const unsafe = evaluateSourceRecord(
      {
        id: 's3',
        title: 'Unsafe URL',
        authority: 'State Dept',
        jurisdictionLabel: 'State · State scheme',
        url: 'javascript:alert(1)',
        lastVerifiedAt: REF_DATE,
        status: 'verified',
      },
      { referenceDate: REF_DATE },
    );
    expect(unsafe.displayUrl).toBeNull();
    expect(unsafe.effectiveStatus).toBe('missing');

    const unofficial = evaluateSourceRecord(
      {
        id: 's4',
        title: 'Third-party summary',
        authority: 'Unknown blog',
        jurisdictionLabel: 'State · State scheme',
        url: 'https://blog.example.com/scheme',
        lastVerifiedAt: REF_DATE,
        status: 'verified',
      },
      { referenceDate: REF_DATE },
    );
    expect(unofficial.isOfficial).toBe(false);
    expect(unofficial.effectiveStatus).toBe('unverified');

    const future = evaluateSourceRecord(
      {
        id: 's5',
        title: 'Future check',
        authority: 'State Dept',
        jurisdictionLabel: 'State · State scheme',
        url: 'https://www.tn.gov.in/',
        lastVerifiedAt: '2027-01-10',
        status: 'verified',
      },
      { referenceDate: REF_DATE },
    );
    expect(future.effectiveStatus).toBe('invalid_date');
  });

  it('distinguishes cross-state variations from same-jurisdiction conflicts and blocks eligibility conclusions', () => {
    const matrix = buildComparisonMatrix(
      SCHEME_CATALOG,
      ['mh-majhi-ladki-bahin', 'ka-gruha-lakshmi', 'tn-kmut'],
      { referenceDate: REF_DATE },
    );

    expect(matrix.ok).toBe(true);
    expect(matrix.hasEnough).toBe(true);
    expect(matrix.eligibilityDecisionAllowed).toBe(false);
    expect(matrix.decisionRefusalReason).toContain('No eligibility conclusion can be made');
    expect(matrix.conflicts.length).toBeGreaterThanOrEqual(1);
    expect(matrix.conflicts[0].schemeId).toBe('mh-majhi-ladki-bahin');
    expect(matrix.counts.missing + matrix.counts.unavailable).toBeGreaterThan(0);
    expect(matrix.counts.stale).toBeGreaterThan(0);

    const residencyRow = matrix.rows.find((r) => r.dimension.id === 'residency');
    expect(residencyRow.crossJurisdictionVariation).toBe(true);
    expect(residencyRow.hasAnyConflict).toBe(false);

    const ageRow = matrix.rows.find((r) => r.dimension.id === 'age');
    expect(ageRow.hasAnyConflict).toBe(true);
    const kaAge = ageRow.cells.find((c) => c.schemeId === 'ka-gruha-lakshmi');
    expect(kaAge.hasValue).toBe(false);
    expect(kaAge.status).toBe('missing');
    expect(kaAge.valueText).toBe('Not stated in recorded source.');
    expect(kaAge.blocksConclusion).toBe(true);
  });

  it('never allows eligibility conclusions even when comparing fresh verified records without conflicts', () => {
    const cleanCatalog = [
      {
        id: 'clean-a',
        name: 'Clean Scheme A',
        stateCode: 'MH',
        stateName: 'Maharashtra',
        jurisdictionLabel: 'Maharashtra · State scheme',
        department: 'Dept A',
        sources: [
          {
            id: 'src-a',
            title: 'Official A',
            authority: 'Dept A',
            jurisdictionLabel: 'Maharashtra · State scheme',
            url: 'https://www.maharashtra.gov.in/',
            lastVerifiedAt: REF_DATE,
            status: 'verified',
          },
        ],
        criteria: {
          residency: { value: 'Resident of A', status: 'verified', sourceIds: ['src-a'] },
          age: { value: '21 to 60', status: 'verified', sourceIds: ['src-a'] },
          marital_or_household_role: { value: 'Adult resident', status: 'verified', sourceIds: ['src-a'] },
          income_limit: { value: 'Up to ₹2 lakh', status: 'verified', sourceIds: ['src-a'] },
          benefit_amount: { value: '₹1,000/mo', status: 'verified', sourceIds: ['src-a'] },
          exclusions: { value: 'Income-tax payers excluded', status: 'verified', sourceIds: ['src-a'] },
          required_linkages: { value: 'Bank account', status: 'verified', sourceIds: ['src-a'] },
          land_or_utility_cap: { value: 'None notified', status: 'verified', sourceIds: ['src-a'] },
          channel_and_verification: { value: 'Official portal', status: 'verified', sourceIds: ['src-a'] },
        },
        conflicts: [],
        revisions: [],
      },
      {
        id: 'clean-b',
        name: 'Clean Scheme B',
        stateCode: 'KA',
        stateName: 'Karnataka',
        jurisdictionLabel: 'Karnataka · State scheme',
        department: 'Dept B',
        sources: [
          {
            id: 'src-b',
            title: 'Official B',
            authority: 'Dept B',
            jurisdictionLabel: 'Karnataka · State scheme',
            url: 'https://www.karnataka.gov.in/',
            lastVerifiedAt: REF_DATE,
            status: 'verified',
          },
        ],
        criteria: {
          residency: { value: 'Resident of B', status: 'verified', sourceIds: ['src-b'] },
          age: { value: '25 to 60', status: 'verified', sourceIds: ['src-b'] },
          marital_or_household_role: { value: 'Adult resident', status: 'verified', sourceIds: ['src-b'] },
          income_limit: { value: 'Up to ₹2.5 lakh', status: 'verified', sourceIds: ['src-b'] },
          benefit_amount: { value: '₹1,500/mo', status: 'verified', sourceIds: ['src-b'] },
          exclusions: { value: 'Government employees excluded', status: 'verified', sourceIds: ['src-b'] },
          required_linkages: { value: 'Bank account', status: 'verified', sourceIds: ['src-b'] },
          land_or_utility_cap: { value: 'None notified', status: 'verified', sourceIds: ['src-b'] },
          channel_and_verification: { value: 'Official portal', status: 'verified', sourceIds: ['src-b'] },
        },
        conflicts: [],
        revisions: [],
      },
    ];

    const matrix = buildComparisonMatrix(cleanCatalog, ['clean-a', 'clean-b'], {
      referenceDate: REF_DATE,
    });
    expect(matrix.eligibilityDecisionAllowed).toBe(false);
    expect(matrix.decisionRefusalReason).toContain('never issues an "Eligible", "Ineligible"');
    const summary = buildPlainTextComparisonSummary(matrix);
    expect(summary).toContain('Informational Only');
    expect(summary).toContain('Maharashtra · State scheme');
    expect(summary).toContain('Karnataka · State scheme');
  });

  it('builds chronological rule diffs and blocks comparisons when revisions share an effective date', () => {
    const mh = SCHEME_CATALOG.find((s) => s.id === 'mh-majhi-ladki-bahin');
    const mhLog = buildSchemeChangeLog(mh, { referenceDate: REF_DATE });
    expect(mhLog.diffs).toHaveLength(1);
    expect(mhLog.diffs[0].summary.modifiedCount).toBe(1);
    expect(mhLog.diffs[0].summary.addedCount).toBe(1);
    const ageChange = mhLog.diffs[0].changes.find((c) => c.ruleId === 'age');
    expect(ageChange.before).toContain('60');
    expect(ageChange.after).toContain('65');

    const conflictLog = buildSchemeChangeLog(
      {
        id: 'eq-date',
        name: 'Conflict Scheme',
        jurisdictionLabel: 'Test · State scheme',
        sources: [],
        revisions: [
          {
            versionId: 'v1',
            effectiveDate: '2025-05-01',
            rules: [{ ruleId: 'age', title: 'Age', value: '21 to 60' }],
          },
          {
            versionId: 'v2',
            effectiveDate: '2025-05-01',
            rules: [{ ruleId: 'age', title: 'Age', value: '21 to 65' }],
          },
          {
            versionId: 'bad-rev',
            effectiveDate: '2025-02-30',
            rules: [{ ruleId: 'age', title: 'Age', value: 'Invalid date' }],
          },
        ],
      },
      { referenceDate: REF_DATE },
    );
    expect(conflictLog.equalDateConflicts).toEqual(['2025-05-01']);
    expect(conflictLog.diffs[0].sameEffectiveDateConflict).toBe(true);
    expect(conflictLog.invalidEntries).toEqual(['bad-rev']);
  });

  it('handles malformed catalogs and duplicate IDs without throwing', () => {
    expect(validateCatalog(null).ok).toBe(false);
    expect(validateCatalog([]).ok).toBe(false);
    const partial = validateCatalog([
      null,
      { id: 'dup', name: 'First', sources: [], criteria: {} },
      { id: 'dup', name: 'Duplicate', sources: [], criteria: {} },
    ]);
    expect(partial.ok).toBe(true);
    expect(partial.schemes).toHaveLength(1);
    expect(partial.issues.length).toBe(2);
  });
});
