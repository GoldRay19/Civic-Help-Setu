import { describe, it, expect } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  INITIAL_OBSERVATIONS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  SAMPLE_CLUSTERS,
} from './catalog.js';
import {
  buildChecklistExport,
  calculateChecklistProgress,
  compareRuleVersions,
  createCorrectionDraft,
  createResidentObservation,
  enrichClusters,
  evaluateSourceFreshness,
  filterClusters,
  resolveJurisdictionRule,
  transitionClusterStage,
} from './clusterEngine.js';
import {
  detectSensitiveContent,
  isSafeOfficialUrl,
  obfuscateCoordinate,
  validateSafeText,
} from './privacy.js';

describe('privacy-safe input handling', () => {
  it('blocks passwords, OTPs, identity numbers, financial data, contacts, and exact GPS', () => {
    expect(detectSensitiveContent('otp: 492817').some((f) => f.code === 'password_or_otp')).toBe(true);
    expect(detectSensitiveContent('password=secret123').some((f) => f.code === 'password_or_otp')).toBe(true);
    expect(detectSensitiveContent('ID 2345 6789 0123').some((f) => f.code === 'aadhaar_like')).toBe(true);
    expect(detectSensitiveContent('PAN ABCDE1234F').some((f) => f.code === 'pan_like')).toBe(true);
    expect(detectSensitiveContent('account 1234567890123456').some((f) => f.code === 'card_or_bank')).toBe(true);
    expect(detectSensitiveContent('pay citizen@oksbi').some((f) => f.code === 'upi_or_ifsc')).toBe(true);
    expect(detectSensitiveContent('mail me@example.com').some((f) => f.code === 'email')).toBe(true);
    expect(detectSensitiveContent('call 9876543210').some((f) => f.code === 'phone')).toBe(true);
    expect(detectSensitiveContent('12.971598, 77.594566').some((f) => f.code === 'exact_gps')).toBe(true);
  });

  it('allows factual civic descriptions and validates official HTTPS URLs', () => {
    const ok = validateSafeText('Three poles near Market Road turn looked dark after dusk.', {
      label: 'Note',
      required: true,
    });
    expect(ok.ok).toBe(true);
    expect(obfuscateCoordinate(30.704689)).toBe(30.705);
    expect(isSafeOfficialUrl('https://mohua.gov.in/')).toBe(true);
    expect(isSafeOfficialUrl('http://mohua.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialUrl('https://user:pass@mohua.gov.in/')).toBe(false);
  });
});

describe('source freshness and conflict detection', () => {
  it('classifies fresh, aging, stale, conflicting, unavailable, and unverified sources', () => {
    const mohua = OFFICIAL_SOURCES.find((s) => s.id === 'src-mohua-main');
    const rti = OFFICIAL_SOURCES.find((s) => s.id === 'src-rti-online');
    const conflict = OFFICIAL_SOURCES.find((s) => s.id === 'src-ulb-sla-v1');
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'src-ppp-disclosure-feed');

    expect(evaluateSourceFreshness(mohua, DEFAULT_REFERENCE_DATE).status).toBe('fresh');
    expect(evaluateSourceFreshness({ ...mohua, lastVerifiedDate: '2026-09-01' }, DEFAULT_REFERENCE_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness(rti, DEFAULT_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness(conflict, DEFAULT_REFERENCE_DATE).status).toBe('conflicting');
    expect(evaluateSourceFreshness(unavailable, DEFAULT_REFERENCE_DATE).status).toBe('unavailable');
    expect(evaluateSourceFreshness({ ...mohua, lastVerifiedDate: null }, DEFAULT_REFERENCE_DATE).status).toBe('unverified');
    expect(evaluateSourceFreshness({ ...mohua, url: 'http://insecure.example' }, DEFAULT_REFERENCE_DATE).status).toBe('unavailable');
  });
});

describe('versioned jurisdiction rules and workflow transitions', () => {
  it('resolves jurisdiction rule versions and compares differences', () => {
    const resolved = resolveJurisdictionRule(JURISDICTION_PROFILES, 'ulb-standard', 'v2.0');
    expect(resolved.rule.version).toBe('v2.0');
    const diffs = compareRuleVersions(resolved.priorRule, resolved.rule);
    expect(diffs.some((d) => d.field === 'Cluster threshold')).toBe(true);
    expect(diffs.some((d) => d.field === 'Critical-zone tagging')).toBe(true);
  });

  it('enforces valid official transitions and rejects unverified observation promotions or PII', () => {
    const sample = SAMPLE_CLUSTERS[0];
    const blockedLayer = transitionClusterStage(sample, 'restoration_claimed', {
      layer: 'observation',
      note: 'Resident thinks it was repaired.',
    });
    expect(blockedLayer.ok).toBe(false);

    const invalidJump = transitionClusterStage(sample, 'verified_restored', {
      layer: 'official',
      note: 'Skipping restoration step.',
    });
    expect(invalidJump.ok).toBe(false);

    const piiBlocked = transitionClusterStage(sample, 'restoration_claimed', {
      layer: 'official',
      note: 'Call officer at 9876543210 for update.',
    });
    expect(piiBlocked.ok).toBe(false);

    const ok = transitionClusterStage(sample, 'restoration_claimed', {
      layer: 'official',
      note: 'Sample work order closed pending dusk check.',
      at: '2026-12-25',
    });
    expect(ok.ok).toBe(true);
    expect(ok.cluster.stage).toBe('restoration_claimed');
    expect(ok.cluster.history).toHaveLength(sample.history.length + 1);
  });
});

describe('observation clustering, filtering, corrections, and checklist export', () => {
  it('keeps resident observations unverified and filters clusters accurately', () => {
    const enriched = enrichClusters(SAMPLE_CLUSTERS, INITIAL_OBSERVATIONS, OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    const ward1 = enriched.find((c) => c.id === 'CL-W1-F11');
    expect(ward1.unverifiedCount).toBe(1);
    expect(ward1.unverifiedObservations[0].verified).toBe(false);
    expect(ward1.meetsClusterThreshold).toBe(true);

    expect(filterClusters(enriched, { query: 'underpass' })).toHaveLength(1);
    expect(filterClusters(enriched, { freshness: 'conflicting' }).map((c) => c.id)).toContain('CL-W2-F21');
    expect(filterClusters(enriched, { query: 'nonexistent-sector-999' })).toHaveLength(0);
  });

  it('validates observation and correction drafts and redacts unsafe private notes on export', () => {
    const badObs = createResidentObservation({
      clusterId: 'CL-W1-F11',
      ward: 'Ward 1',
      approxGrid: 'Sector W1-A2',
      lightState: 'off',
      note: 'My Aadhaar is 2345 6789 0123 near the gate',
    });
    expect(badObs.ok).toBe(false);

    const goodObs = createResidentObservation({
      clusterId: 'CL-W1-F11',
      ward: 'Ward 1',
      approxGrid: 'Sector W1-A2',
      lightState: 'dim',
      note: 'Corner stretch dim after 19:30.',
    });
    expect(goodObs.ok).toBe(true);
    expect(goodObs.observation.verified).toBe(false);

    const draft = createCorrectionDraft({
      reasonId: 'stale_source',
      targetRef: 'src-rti-online',
      details: 'Last-verified date is over 180 days old.',
    });
    expect(draft.ok).toBe(true);

    const progress = calculateChecklistProgress({ 'chk-src-url': true, 'chk-ev-grid': true });
    expect(progress.completed).toBe(2);

    const exported = buildChecklistExport({
      jurisdictionName: 'Illustrative ULB Profile',
      ruleVersion: 'v2.0',
      checkedMap: { 'chk-src-url': true },
      privateNote: 'otp: 123456',
      correctionDrafts: [draft.draft],
    });
    expect(exported).toContain('[x] Confirm the active circular');
    expect(exported).toContain('[Redacted: remove sensitive data before exporting.]');
    expect(exported).not.toContain('123456');
    expect(exported).toContain('competent municipal authority');
  });
});
