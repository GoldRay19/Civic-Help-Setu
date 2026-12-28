import { beforeEach, describe, expect, it } from 'vitest';
import { SAMPLE_INSTITUTIONS } from './catalog.js';
import {
  buildSafeCsvExport,
  buildSafeExportPayload,
  buildSafeReportingPlan,
  computeSummaryMetrics,
  enrichInstitutions,
  evaluateSourceHealth,
  filterInstitutions,
  getDistrictOptions,
  resolveAuthorityGuidance,
} from './engine.js';
import { findForbiddenKeys } from './privacy.js';
import {
  STORAGE_KEY,
  clearLocalReferences,
  loadLocalReferences,
  saveLocalReferences,
} from './storage.js';

const REF_DATE = '2026-12-28';

describe('childCareInstitutionPortal engine & storage (#6462)', () => {
  beforeEach(() => {
    clearLocalReferences();
  });

  it('classifies healthy, review_due_soon, stale, unavailable, missing_provenance, and conflicting records', () => {
    expect(
      evaluateSourceHealth(
        {
          sourceUrl: 'https://wcd.gov.in/',
          jurisdiction: 'Maharashtra',
          verifiedAt: '2026-12-10',
          retrievalStatus: 'verified',
        },
        { referenceDate: REF_DATE }
      ).status
    ).toBe('healthy');

    expect(
      evaluateSourceHealth(
        {
          sourceUrl: 'https://wbcdwdsw.gov.in/',
          jurisdiction: 'West Bengal',
          verifiedAt: '2026-08-20',
          retrievalStatus: 'verified',
        },
        { referenceDate: REF_DATE }
      ).status
    ).toBe('review_due_soon');

    expect(
      evaluateSourceHealth(
        {
          sourceUrl: 'https://www.tnsocialwelfare.tn.gov.in/',
          jurisdiction: 'Tamil Nadu',
          verifiedAt: '2026-05-15',
          retrievalStatus: 'verified',
        },
        { referenceDate: REF_DATE }
      ).status
    ).toBe('stale');

    expect(
      evaluateSourceHealth(
        {
          sourceUrl: 'https://wcd.up.gov.in/',
          jurisdiction: 'Uttar Pradesh',
          verifiedAt: '2026-05-01',
          retrievalStatus: 'unavailable',
        },
        { referenceDate: REF_DATE }
      ).status
    ).toBe('unavailable');

    expect(
      evaluateSourceHealth(
        {
          sourceUrl: 'http://insecure.example.com/',
          jurisdiction: 'Unknown',
          verifiedAt: 'bad-date',
        },
        { referenceDate: REF_DATE }
      ).status
    ).toBe('missing_provenance');

    expect(
      evaluateSourceHealth(
        {
          sourceUrl: 'https://wbcdwdsw.gov.in/',
          jurisdiction: 'West Bengal',
          verifiedAt: '2026-08-20',
          retrievalStatus: 'verified',
        },
        {
          conflicts: [{ field: 'sanctionedCapacity' }],
          referenceDate: REF_DATE,
        }
      ).status
    ).toBe('conflicting');
  });

  it('filters directory records accurately and computes summary metrics', () => {
    const enriched = enrichInstitutions(SAMPLE_INSTITUTIONS, REF_DATE);
    const metrics = computeSummaryMetrics(enriched);

    expect(metrics.total).toBe(6);
    expect(metrics.registered).toBe(3);
    expect(metrics.actionAttention).toBe(3);
    expect(metrics.staleOrUnavailable).toBe(2);
    expect(metrics.conflicting).toBe(1);

    expect(filterInstitutions(enriched, { stateCode: 'MH' })).toHaveLength(1);
    expect(filterInstitutions(enriched, { sourceHealth: 'stale' })).toHaveLength(1);
    expect(filterInstitutions(enriched, { sourceHealth: 'unavailable' })).toHaveLength(1);
    expect(filterInstitutions(enriched, { onlyOpenCorrectiveActions: true })).toHaveLength(3);
    expect(filterInstitutions(enriched, { query: 'no-matching-record-xyz' })).toHaveLength(0);
    expect(getDistrictOptions('MH')).toContain('Pune');
  });

  it('resolves state/district authority guidance and flags unavailable/stale state sources', () => {
    const mh = resolveAuthorityGuidance('MH', 'register_or_renew', REF_DATE);
    expect(mh.profile.districtAuthority).toContain('DWCDO');
    expect(mh.focus.keySteps.length).toBeGreaterThan(2);
    expect(mh.sourceHealth.status).toBe('healthy');

    const up = resolveAuthorityGuidance('UP', 'verify_recognition', REF_DATE);
    expect(up.profile.districtAuthority).toContain('District Probation Officer');
    expect(up.sourceHealth.status).toBe('unavailable');

    const tn = resolveAuthorityGuidance('TN', 'report_concern', REF_DATE);
    expect(tn.sourceHealth.status).toBe('stale');
  });

  it('builds emergency-first safe reporting plans', () => {
    const immediate = buildSafeReportingPlan('immediate_danger');
    expect(immediate.channels[0].id).toBe('ch_112');
    expect(immediate.headline).toContain('112');

    const concern = buildSafeReportingPlan('safety_concern');
    expect(concern.channels[0].id).toBe('ch_1098');

    const compliance = buildSafeReportingPlan('unregistered_or_inspection');
    expect(compliance.channels[0].id).toBe('ch_cwc_dcpu');
  });

  it('produces privacy-safe JSON and CSV exports without forbidden keys', () => {
    const enriched = enrichInstitutions(SAMPLE_INSTITUTIONS, REF_DATE);
    const jsonPayload = buildSafeExportPayload(enriched, REF_DATE);
    expect(jsonPayload.recordCount).toBe(6);
    expect(findForbiddenKeys(jsonPayload)).toEqual([]);

    const csv = buildSafeCsvExport(enriched);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(7);
    expect(lines[0]).toContain('Official Source URL');
  });

  it('persists sanitized local references safely and recovers from corrupt storage payloads', () => {
    saveLocalReferences([
      {
        id: 'r1',
        maskedReference: 'ref-mh-2026-xx01',
        stateCode: 'MH',
        channelId: 'ch_1098',
        stageId: 'authority_contacted',
        loggedDate: '2026-12-28',
        sanitizedNote: 'Child: Hidden Name contacted 9876543210',
      },
      {
        id: 'r2',
        maskedReference: 'invalid email@example.com',
        sanitizedNote: 'should be dropped',
      },
    ]);

    const loaded = loadLocalReferences();
    expect(loaded.recoveredFromCorruption).toBe(false);
    expect(loaded.references).toHaveLength(1);
    expect(loaded.references[0].maskedReference).toBe('REF-MH-2026-XX01');
    expect(loaded.references[0].sanitizedNote).not.toContain('Hidden Name');
    expect(loaded.references[0].sanitizedNote).not.toContain('9876543210');
    expect(loaded.references[0].officiallyConfirmed).toBe(false);

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
      const recovered = loadLocalReferences();
      expect(recovered.recoveredFromCorruption).toBe(true);
      expect(recovered.references).toEqual([]);
    }
  });
});
