import { describe, expect, it } from 'vitest';
import { DIRECTORY_RECORDS, STATE_PROFILES } from './catalog.js';
import {
  buildChecklistForSelection,
  enrichDirectoryRecords,
  filterDirectoryRecords,
  resolveGuidedWorkflow,
  resolveJurisdictionContext,
} from './engine.js';
import {
  AREA_TYPES,
  FRESHNESS_STATUS,
  GEOGRAPHY_TIERS,
  daysBetweenIsoDates,
  evaluateSourceFreshness,
  isValidIsoDate,
  sanitizeOfficialUrl,
  validateProvenanceRecord,
} from './schema.js';

const REF_DATE = '2026-12-30';

describe('schema date, URL, and freshness validation (#6899)', () => {
  it('validates real ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
    expect(daysBetweenIsoDates('2026-10-01', '2026-12-30')).toBe(90);
  });

  it('sanitizes official URLs strictly to valid HTTPS links and identifies govt hosts', () => {
    expect(sanitizeOfficialUrl('https://wcd.gov.in/')).toEqual({
      ok: true,
      url: 'https://wcd.gov.in/',
      isOfficialDomain: true,
      reason: '',
    });
    expect(sanitizeOfficialUrl('https://www.indiacode.nic.in/').isOfficialDomain).toBe(true);
    expect(sanitizeOfficialUrl('https://example.org/info')).toEqual({
      ok: true,
      url: 'https://example.org/info',
      isOfficialDomain: false,
      reason: '',
    });
    expect(sanitizeOfficialUrl('http://wcd.gov.in/').ok).toBe(false);
    expect(sanitizeOfficialUrl('javascript:alert(1)').ok).toBe(false);
    expect(sanitizeOfficialUrl('https:// Delhi.gov.in/').ok).toBe(false);
    expect(sanitizeOfficialUrl('https://user:pass@wcd.gov.in/').ok).toBe(false);
  });

  it('detects missing provenance, future verification, expired validity, and non-gov domains', () => {
    const missing = validateProvenanceRecord({ issuingAuthority: 'MWCD' });
    expect(missing.valid).toBe(false);
    expect(missing.missingFields).toEqual(
      expect.arrayContaining(['sourceUrl', 'lastVerifiedDate', 'applicableGeography', 'ruleVersion']),
    );

    const futureDate = evaluateSourceFreshness(
      {
        issuingAuthority: 'MWCD',
        sourceUrl: 'https://wcd.gov.in/',
        lastVerifiedDate: '2027-01-15',
        applicableGeography: 'All India',
        ruleVersion: 'V1',
      },
      { referenceDate: REF_DATE },
    );
    expect(futureDate.status).toBe(FRESHNESS_STATUS.INCOMPLETE);

    const expired = evaluateSourceFreshness(
      {
        issuingAuthority: 'MWCD',
        sourceUrl: 'https://wcd.gov.in/',
        lastVerifiedDate: '2026-12-20',
        validUntil: '2026-12-01',
        applicableGeography: 'All India',
        ruleVersion: 'V1',
      },
      { referenceDate: REF_DATE },
    );
    expect(expired.status).toBe(FRESHNESS_STATUS.OUTDATED);

    const nonGov = evaluateSourceFreshness(
      {
        issuingAuthority: 'Example',
        sourceUrl: 'https://example.org/',
        lastVerifiedDate: '2026-12-20',
        applicableGeography: 'All India',
        ruleVersion: 'V1',
      },
      { referenceDate: REF_DATE },
    );
    expect(nonGov.status).toBe(FRESHNESS_STATUS.INCOMPLETE);
    expect(nonGov.invalidFields).toContain('sourceUrl');
  });
});

describe('4-tier jurisdiction resolution & catalog edge cases (#6899)', () => {
  it('covers all 6 freshness statuses in the bundled catalog and filters out private records', () => {
    const enriched = enrichDirectoryRecords(
      [
        ...DIRECTORY_RECORDS,
        {
          id: 'private-leak-test',
          name: 'Should never appear',
          visibility: 'private_review_only',
          publicDisplayAllowed: false,
        },
      ],
      { referenceDate: REF_DATE },
    );
    const statuses = new Set(enriched.map((r) => r.freshness.status));
    expect(statuses).toContain(FRESHNESS_STATUS.ACTIVE);
    expect(statuses).toContain(FRESHNESS_STATUS.STALE);
    expect(statuses).toContain(FRESHNESS_STATUS.OUTDATED);
    expect(statuses).toContain(FRESHNESS_STATUS.CONFLICTING);
    expect(statuses).toContain(FRESHNESS_STATUS.INCOMPLETE);
    expect(statuses).toContain(FRESHNESS_STATUS.UNAVAILABLE);
    expect(enriched.some((r) => r.id === 'private-leak-test')).toBe(false);
  });

  it('distinguishes urban WCPC vs rural VLCPC for Karnataka across all 4 tiers', () => {
    const urban = resolveJurisdictionContext({
      stateCode: 'KA',
      areaType: AREA_TYPES.URBAN,
      referenceDate: REF_DATE,
    });
    const rural = resolveJurisdictionContext({
      stateCode: 'KA',
      areaType: AREA_TYPES.RURAL,
      referenceDate: REF_DATE,
    });

    expect(urban.tierBuckets[GEOGRAPHY_TIERS.CENTRAL].length).toBeGreaterThan(0);
    expect(urban.tierBuckets[GEOGRAPHY_TIERS.STATE]).toHaveLength(1);
    expect(urban.tierBuckets[GEOGRAPHY_TIERS.DISTRICT]).toHaveLength(1);
    expect(urban.tierBuckets[GEOGRAPHY_TIERS.LOCAL][0].id).toBe('ka-local-urban-wcpc');
    expect(rural.tierBuckets[GEOGRAPHY_TIERS.LOCAL][0].id).toBe('ka-local-rural-vlcpc');
    expect(urban.dataQualitySummary.hasIssues).toBe(false);
  });

  it('surfaces conflicting notices side by side for Maharashtra', () => {
    const ctx = resolveJurisdictionContext({
      stateCode: 'MH',
      areaType: AREA_TYPES.URBAN,
      referenceDate: REF_DATE,
    });
    expect(ctx.conflictGroups).toHaveLength(1);
    expect(ctx.conflictGroups[0].records).toHaveLength(2);
    expect(ctx.dataQualitySummary.counts[FRESHNESS_STATUS.CONFLICTING]).toBe(2);
    expect(ctx.dataQualitySummary.alerts.join(' ')).toContain('Conflicting');
  });

  it('surfaces stale (DL), superseded/outdated (TN), incomplete (UP), and unavailable (AS) records with fallback', () => {
    const dl = resolveJurisdictionContext({ stateCode: 'DL', areaType: AREA_TYPES.URBAN, referenceDate: REF_DATE });
    expect(dl.dataQualitySummary.counts[FRESHNESS_STATUS.STALE]).toBeGreaterThanOrEqual(1);

    const tn = resolveJurisdictionContext({ stateCode: 'TN', areaType: AREA_TYPES.URBAN, referenceDate: REF_DATE });
    expect(tn.dataQualitySummary.counts[FRESHNESS_STATUS.OUTDATED]).toBe(1);
    const oldCircular = tn.tierBuckets[GEOGRAPHY_TIERS.STATE].find((r) => r.id === 'tn-state-circular-old');
    expect(oldCircular.supersededByVersion).toBe('TN-DSD-MV-2026-Current');

    const up = resolveJurisdictionContext({ stateCode: 'UP', areaType: AREA_TYPES.RURAL, referenceDate: REF_DATE });
    expect(up.dataQualitySummary.counts[FRESHNESS_STATUS.INCOMPLETE]).toBeGreaterThanOrEqual(1);

    const as = resolveJurisdictionContext({ stateCode: 'AS', areaType: AREA_TYPES.RURAL, referenceDate: REF_DATE });
    expect(as.dataQualitySummary.counts[FRESHNESS_STATUS.UNAVAILABLE]).toBe(1);
    expect(as.fallbackAuthority?.id).toBe('as-state-scps');

    expect(STATE_PROFILES).toHaveLength(6);
  });

  it('supports multi-facet filtering and returns empty array when nothing matches', () => {
    const enriched = enrichDirectoryRecords(DIRECTORY_RECORDS, { referenceDate: REF_DATE });
    const conflicts = filterDirectoryRecords(enriched, {
      freshnessStatus: FRESHNESS_STATUS.CONFLICTING,
    });
    expect(conflicts).toHaveLength(2);

    const kaLocal = filterDirectoryRecords(enriched, {
      stateCode: 'KA',
      tier: GEOGRAPHY_TIERS.LOCAL,
      areaType: AREA_TYPES.RURAL,
    });
    expect(kaLocal.map((r) => r.id)).toEqual(['ka-local-rural-vlcpc']);

    const empty = filterDirectoryRecords(enriched, { query: 'zzzz-no-such-office' });
    expect(empty).toEqual([]);
  });
});

describe('guided workflow & checklist tailoring (#6899)', () => {
  it('routes immediate danger as emergency priority and includes linked official sources', () => {
    const ctx = resolveJurisdictionContext({ stateCode: 'KA', areaType: AREA_TYPES.URBAN, referenceDate: REF_DATE });
    const result = resolveGuidedWorkflow({
      situation: 'immediate',
      role: 'young_person',
      reportStatus: 'not_yet',
      jurisdictionContext: ctx,
    });
    expect(result.priorityLevel).toBe('emergency');
    expect(result.headline).toContain('112');
    expect(result.roleGuidance).toContain('safe');
    expect(result.linkedRecords.length).toBeGreaterThan(0);
    expect(result.linkedRecords.every((r) => r.freshness?.safeUrl)).toBe(true);
  });

  it('adds local-source caveat when jurisdiction has unavailable/stale/conflicting entries', () => {
    const asCtx = resolveJurisdictionContext({ stateCode: 'AS', areaType: AREA_TYPES.RURAL, referenceDate: REF_DATE });
    const res = resolveGuidedWorkflow({
      situation: 'missing',
      role: 'guardian',
      reportStatus: 'formal',
      jurisdictionContext: asCtx,
    });
    expect(res.priorityLevel).toBe('urgent_statutory');
    expect(res.fallbackNote).toContain('Assam State Child Protection Society');
    expect(res.headline.toLowerCase()).toContain('missing');
  });

  it('tailors preparation checklist items by situation and urban/rural area type', () => {
    const enriched = enrichDirectoryRecords(DIRECTORY_RECORDS, { referenceDate: REF_DATE });
    const missingUrban = buildChecklistForSelection({
      situation: 'missing',
      areaType: AREA_TYPES.URBAN,
      enrichedRecords: enriched,
    });
    expect(missingUrban.some((i) => i.id === 'chk-missing-io-handoff')).toBe(true);
    expect(missingUrban.some((i) => i.id === 'chk-rural-local-link')).toBe(false);

    const supportRural = buildChecklistForSelection({
      situation: 'support',
      areaType: AREA_TYPES.RURAL,
      enrichedRecords: enriched,
    });
    expect(supportRural.some((i) => i.id === 'chk-rural-local-link')).toBe(true);
    expect(supportRural.some((i) => i.id === 'chk-urban-local-link')).toBe(false);
    expect(supportRural.some((i) => i.id === 'chk-state-specific-forms')).toBe(true);
  });
});
