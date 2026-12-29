import { describe, expect, it } from 'vitest';
import { MARKET_FIRE_SOURCE_CATALOG } from '../data/marketFireSafetyCatalog.js';
import { SYNTHETIC_MARKET_DISCLOSURES } from '../data/marketFireSafetyFixtures.js';
import {
  buildMarketAggregateMetrics,
  canTransitionCorrectiveStatus,
  computeMarketRecordDiff,
  evaluateSourceFreshness,
  generateMarketFireSummary,
  getMarketFireCatalog,
  isValidIsoDate,
  mapMarketHazardToAuthorities,
  requireMarketFireAuditAccess,
  requireMarketFireReviewAccess,
  scanForMarketFireSensitiveInput,
  searchMarketFireRecords,
  upsertCatalogRecords,
  validateCatalogIntegrity,
  validateMarketCorrectionPayload,
  validateMarketFireSourceRecord,
  validateMarketReviewTransition,
} from './marketFireSafetyEngine.js';
import { PermissionDeniedError } from './accessControl.js';

describe('marketFireSafetyEngine (#4335)', () => {
  it('validates the entire bundled catalog with zero schema, date, URL, or cycle errors', () => {
    const res = validateCatalogIntegrity(MARKET_FIRE_SOURCE_CATALOG, {
      referenceDate: '2026-12-28',
    });
    expect(res.valid).toBe(true);
    expect(res.errors).toEqual([]);
  });

  it('rejects invalid calendar dates, future verification dates, non-HTTPS URLs, and relationship cycles', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-12-28')).toBe(true);

    const badRecord = {
      ...MARKET_FIRE_SOURCE_CATALOG[0],
      id: 'MFS-IN-TEST-999',
      source: {
        ...MARKET_FIRE_SOURCE_CATALOG[0].source,
        url: 'http://insecure.gov.in/test',
        lastVerifiedDate: '2028-01-01',
      },
    };
    const check = validateMarketFireSourceRecord(badRecord, { referenceDate: '2026-12-28' });
    expect(check.valid).toBe(false);
    expect(check.errors.join(' ')).toMatch(/HTTPS/i);
    expect(check.errors.join(' ')).toMatch(/future/i);

    const cyclicA = {
      ...MARKET_FIRE_SOURCE_CATALOG[0],
      id: 'MFS-IN-CYCA-901',
      nextRecordId: 'MFS-IN-CYCB-902',
    };
    const cyclicB = {
      ...MARKET_FIRE_SOURCE_CATALOG[0],
      id: 'MFS-IN-CYCB-902',
      nextRecordId: 'MFS-IN-CYCA-901',
    };
    const cycleRes = validateCatalogIntegrity([cyclicA, cyclicB], {
      referenceDate: '2026-12-28',
    });
    expect(cycleRes.valid).toBe(false);
    expect(cycleRes.errors.join(' ')).toMatch(/cycle/i);
  });

  it('supports idempotent upsert operations and rejects version downgrades', () => {
    const standaloneBase = [
      { ...MARKET_FIRE_SOURCE_CATALOG[0], nextRecordId: undefined },
    ];
    const sameRes = upsertCatalogRecords(standaloneBase, [standaloneBase[0]], {
      referenceDate: '2026-12-28',
    });
    expect(sameRes.ok).toBe(true);
    expect(sameRes.unchanged).toBe(1);
    expect(sameRes.inserted).toBe(0);

    const added = {
      ...standaloneBase[0],
      id: 'MFS-IN-NEWW-910',
      recordVersion: 2,
    };
    const insertRes = upsertCatalogRecords(standaloneBase, [added], {
      referenceDate: '2026-12-28',
    });
    expect(insertRes.ok).toBe(true);
    expect(insertRes.inserted).toBe(1);
    expect(insertRes.records).toHaveLength(2);

    const older = { ...added, recordVersion: 1 };
    const downgrade = upsertCatalogRecords(insertRes.records, [older], {
      referenceDate: '2026-12-28',
    });
    expect(downgrade.ok).toBe(false);
    expect(downgrade.errors[0]).toMatch(/older/i);
  });

  it('flags stale, future-dated, unavailable, and conflicting records as non-current-verified', () => {
    const stale = evaluateSourceFreshness(
      {
        freshnessTier: 'inspection_disclosure',
        verificationStatus: 'verified',
        source: { url: 'https://dfs.delhigovt.nic.in/', lastVerifiedDate: '2026-01-01' },
      },
      '2026-12-28'
    );
    expect(stale.isStale).toBe(true);
    expect(stale.canPresentAsCurrentVerified).toBe(false);

    const unavailable = evaluateSourceFreshness(
      {
        freshnessTier: 'municipal_market_circular',
        verificationStatus: 'unavailable',
        source: { url: null, lastVerifiedDate: '2026-12-27' },
      },
      '2026-12-28'
    );
    expect(unavailable.canPresentAsCurrentVerified).toBe(false);

    const future = evaluateSourceFreshness(
      {
        freshnessTier: 'statutory_framework',
        verificationStatus: 'verified',
        source: { url: 'https://www.bis.gov.in/', lastVerifiedDate: '2027-03-01' },
      },
      '2026-12-28'
    );
    expect(future.isFutureDated).toBe(true);
    expect(future.canPresentAsCurrentVerified).toBe(false);
  });

  it('searches with plain-language synonyms, filters deterministically, and explains match logic', () => {
    const catalog = getMarketFireCatalog({
      records: MARKET_FIRE_SOURCE_CATALOG,
      referenceDate: '2026-12-28',
    });

    const wiringRes = searchMarketFireRecords(catalog, {
      query: 'wiring',
      sortBy: 'authority_tier',
    });
    expect(wiringRes.items.length).toBeGreaterThan(0);
    expect(wiringRes.items[0].matchExplanation).toMatch(/does not determine legal compliance/i);
    expect(wiringRes.items.some((r) => r.id === 'MFS-IN-CEAR-003')).toBe(true);

    const staleOnly = searchMarketFireRecords(catalog, { freshnessState: 'stale' });
    expect(staleOnly.items.some((r) => r.id === 'MFS-IN-STAL-017')).toBe(true);
  });

  it('maps 5 competent authority tiers and workflow stages accurately and warns on unlisted states', () => {
    const delhiPlan = mapMarketHazardToAuthorities({
      state: 'Delhi',
      marketType: 'municipal_enclosed_market',
      hazardCategory: 'blocked_exits',
    });
    expect(delhiPlan.tiers).toHaveLength(5);
    expect(delhiPlan.stageGuidance).toHaveLength(5);
    expect(delhiPlan.unlistedStateWarning).toBeNull();
    expect(delhiPlan.tiers.find((t) => t.level === 'state').record.id).toBe('MFS-DL-DFSP-005');

    const unlisted = mapMarketHazardToAuthorities({
      state: 'Goa',
      marketType: 'weekly_or_street_bazaar',
      hazardCategory: 'unsafe_wiring',
    });
    expect(unlisted.unlistedStateWarning).toMatch(/not catalogued here/i);
  });

  it('blocks premature corrective closure without documented inspection reference', () => {
    const blocked = canTransitionCorrectiveStatus('observed_unverified', 'rectification_recorded', {
      hasInspectionRef: false,
    });
    expect(blocked.allowed).toBe(false);

    const allowed = canTransitionCorrectiveStatus('observed_unverified', 'rectification_recorded', {
      hasInspectionRef: true,
    });
    expect(allowed.allowed).toBe(true);
  });

  it('excludes personal identifiers from aggregates, drafts, corrections, and omits stale refs from summaries', () => {
    const catalog = getMarketFireCatalog({
      records: MARKET_FIRE_SOURCE_CATALOG,
      referenceDate: '2026-12-28',
    });
    const metrics = buildMarketAggregateMetrics(catalog, SYNTHETIC_MARKET_DISCLOSURES);
    expect(metrics.containsPersonalIdentifiers).toBe(false);
    expect(metrics.staleCount).toBeGreaterThanOrEqual(1);

    const piiScan = scanForMarketFireSensitiveInput('Contact 9876543210 or Aadhaar 2345 6789 0123');
    expect(piiScan.hasSensitive).toBe(true);

    const badCorr = validateMarketCorrectionPayload({
      submissionKind: 'source_correction',
      recordId: 'MFS-DL-DFSP-005',
      reason: 'broken_official_link',
      note: 'Call me at 9876543210 for updated URL',
    });
    expect(badCorr.valid).toBe(false);

    const summary = generateMarketFireSummary({
      form: { state: 'Delhi', marketLabel: 'Demo Wing', hazardCategory: 'unsafe_wiring' },
      catalogRecords: catalog,
      generatedDate: '2026-12-28',
    });
    expect(summary.text).toContain('UNVERIFIED COMMUNITY OBSERVATION');
    expect(summary.text).not.toContain('MFS-IN-STAL-017');
  });

  it('enforces optimistic concurrency, diffing, and client RBAC permissions', () => {
    const conflict = validateMarketReviewTransition(
      { revision: 2 },
      { action: 'approve', reason: 'Verified portal check', expectedRevision: 1 },
      '2026-12-28T10:00:00Z'
    );
    expect(conflict.valid).toBe(false);
    expect(conflict.conflict).toBe(true);

    const ok = validateMarketReviewTransition(
      { revision: 1, statusOverride: 'partial' },
      {
        action: 'correct',
        reason: 'Updated verified URL',
        expectedRevision: 1,
        correctedUrl: 'https://dfs.delhigovt.nic.in/',
      },
      '2026-12-28T10:00:00Z'
    );
    expect(ok.valid).toBe(true);
    const diff = computeMarketRecordDiff({ statusOverride: 'partial' }, ok.nextOverlay);
    expect(diff.some((d) => d.field === 'statusOverride')).toBe(true);

    expect(() => requireMarketFireReviewAccess({ id: 'c1', role: 'citizen' })).toThrow(
      PermissionDeniedError
    );
    expect(() => requireMarketFireAuditAccess(null)).toThrow(PermissionDeniedError);
    expect(() => requireMarketFireReviewAccess({ id: 'a1', role: 'admin' })).not.toThrow();
    expect(() => requireMarketFireAuditAccess({ id: 'a1', role: 'admin' })).not.toThrow();
  });
});
