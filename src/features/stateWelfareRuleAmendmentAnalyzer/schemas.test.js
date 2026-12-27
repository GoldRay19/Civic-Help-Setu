import { describe, expect, it } from 'vitest';
import { createInitialAnalyzerDataset } from './dataset.js';
import {
  DATA_LAYERS,
  ENTITY_TYPES,
  assertNoForbiddenDecisionClaims,
  buildJurisdictionKey,
  findForbiddenDecisionClaims,
  validateEntityRecord,
} from './schemas.js';
import { isOfficialGovUrl } from './privacy.js';

describe('stateWelfareRuleAmendmentAnalyzer schemas (#5600)', () => {
  it('validates every official entity in the initial multi-state dataset', () => {
    const dataset = createInitialAnalyzerDataset();
    const collections = [
      dataset.authorities,
      dataset.jurisdictions,
      dataset.schemes,
      dataset.documents,
      dataset.ruleVersions,
      dataset.amendments,
    ];

    collections.forEach((items) => {
      expect(items.length).toBeGreaterThanOrEqual(5);
      items.forEach((item) => {
        const res = validateEntityRecord(item, { isOfficialUrlFn: isOfficialGovUrl });
        expect(res.errors, `Entity ${item.id} failed validation: ${res.errors.join('; ')}`).toEqual([]);
        expect(res.valid).toBe(true);
      });
    });

    expect(() => assertNoForbiddenDecisionClaims(dataset)).not.toThrow();
  });

  it('builds deterministic normalized jurisdiction keys', () => {
    expect(
      buildJurisdictionKey({
        stateCode: 'OD',
        district: 'Priority Districts',
        urbanRuralScope: 'rural_and_notified_ulb',
      }),
    ).toBe('od/priority-districts/rural-and-notified-ulb');
  });

  it('rejects records with forbidden legal determination, auto-submission, or endorsement claims', () => {
    const dataset = createInitialAnalyzerDataset();
    const tainted = {
      ...dataset.amendments[0],
      legalDetermination: 'Approved',
      officialEndorsement: true,
    };

    const hits = findForbiddenDecisionClaims(tainted);
    expect(hits.length).toBeGreaterThanOrEqual(2);

    const validation = validateEntityRecord(tainted, { isOfficialUrlFn: isOfficialGovUrl });
    expect(validation.valid).toBe(false);
    expect(() => assertNoForbiddenDecisionClaims(tainted)).toThrow();
  });

  it('rejects official rule records missing immutable changeHistory or using non-government URLs', () => {
    const dataset = createInitialAnalyzerDataset();
    const badRule = {
      ...dataset.ruleVersions[0],
      dataLayer: DATA_LAYERS.OFFICIAL,
      changeHistory: [],
      provenance: {
        ...dataset.ruleVersions[0].provenance,
        sourceUrl: 'https://unofficial-blog.example.com/welfare-rules',
      },
    };

    const res = validateEntityRecord(badRule, { isOfficialUrlFn: isOfficialGovUrl });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('changeHistory'))).toBe(true);
    expect(res.errors.some((e) => e.includes('.gov.in/.nic.in'))).toBe(true);
  });

  it('rejects unsupported entity types', () => {
    const res = validateEntityRecord({ entityType: 'unknown_entity' });
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toContain(ENTITY_TYPES.AUTHORITY ? 'Unsupported entityType' : 'Unsupported');
  });
});
