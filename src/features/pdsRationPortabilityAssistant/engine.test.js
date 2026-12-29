import { describe, expect, it } from 'vitest';
import {
  buildComplaintDraft,
  buildCorrectionDraft,
  buildEvidenceChecklist,
  buildFollowUpExports,
  evaluateEntitlementSafeguard,
  evaluateSourceFreshness,
  getSourceById,
  resolvePdsRoute,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('marks verified recent sources as usable', () => {
    const res = evaluateSourceFreshness(getSourceById('src-impds'), '2026-12-30');
    expect(res.effectiveStatus).toBe('verified');
    expect(res.isUsableAsCurrentVerified).toBe(true);
    expect(res.ageDays).toBe(0);
  });

  it('flags state portal verification older than 60 days as stale', () => {
    const up = getSourceById('src-state-up'); // 2026-10-01
    const res = evaluateSourceFreshness(up, '2026-12-30');
    expect(res.effectiveStatus).toBe('stale');
    expect(res.isUsableAsCurrentVerified).toBe(false);
    expect(res.ageDays).toBeGreaterThan(60);
  });

  it('keeps conflicting, missing, unavailable, expired, and out-of-scope states transparent', () => {
    expect(evaluateSourceFreshness(getSourceById('src-nfsa-helplines'), '2026-12-30').effectiveStatus).toBe('conflicting');
    expect(evaluateSourceFreshness(getSourceById('src-district-dgro-roster'), '2026-12-30').effectiveStatus).toBe('missing');
    expect(evaluateSourceFreshness(getSourceById('src-unavailable-local-circular'), '2026-12-30').effectiveStatus).toBe('unavailable');
    expect(evaluateSourceFreshness(getSourceById('src-legacy-state-entitlement'), '2026-12-30').effectiveStatus).toBe('expired');
    expect(evaluateSourceFreshness(getSourceById('src-nch-out-of-scope'), '2026-12-30').effectiveStatus).toBe('out_of_scope');
    expect(evaluateSourceFreshness(null, '2026-12-30').effectiveStatus).toBe('missing');
  });

  it('flags future verification dates as stale', () => {
    const src = { ...getSourceById('src-nfsa-portal'), lastVerifiedDate: '2027-02-01' };
    const res = evaluateSourceFreshness(src, '2026-12-30');
    expect(res.effectiveStatus).toBe('stale');
    expect(res.isUsableAsCurrentVerified).toBe(false);
  });
});

describe('resolvePdsRoute', () => {
  it('handles inter-state ONORC portability with home vs destination awareness', () => {
    const route = resolvePdsRoute({
      homeStateId: 'br',
      destinationStateId: 'mh',
      issueType: 'portability',
      cardCategory: 'phh',
      referenceDate: '2026-12-30',
    });
    expect(route.isInterState).toBe(true);
    expect(route.activeJurisdiction.id).toBe('mh');
    expect(route.sources.some((s) => s.id === 'src-impds')).toBe(true);
    expect(route.sources.some((s) => s.id === 'src-cpgrams')).toBe(true);
    expect(route.warnings.some((w) => w.includes('do not surrender your home-state card'))).toBe(true);
  });

  it('routes member seeding back to the home state even when residing elsewhere', () => {
    const route = resolvePdsRoute({
      homeStateId: 'up',
      destinationStateId: 'dl',
      issueType: 'member_seeding',
      cardCategory: 'phh',
      referenceDate: '2026-12-30',
    });
    expect(route.activeJurisdiction.id).toBe('up');
    expect(route.warnings.some((w) => w.includes('freshness review window'))).toBe(true);
  });

  it('falls back cleanly for unlisted states and warns transparently', () => {
    const route = resolvePdsRoute({
      homeStateId: 'other',
      destinationStateId: 'other',
      issueType: 'dealer_complaint',
      cardCategory: 'aay',
      referenceDate: '2026-12-30',
    });
    expect(route.activeJurisdiction.id).toBe('other');
    expect(route.sources.some((s) => s.id === 'src-nfsa-grievance-dir')).toBe(true);
    expect(route.warnings.some((w) => w.includes('national NFSA fallback directory'))).toBe(true);
  });

  it('includes biometric fallback steps only for biometric failure workflow', () => {
    const bio = resolvePdsRoute({ issueType: 'biometric_failure', cardCategory: 'aay' });
    const other = resolvePdsRoute({ issueType: 'dealer_complaint', cardCategory: 'aay' });
    expect(bio.biometricFallbackSteps.length).toBeGreaterThan(3);
    expect(other.biometricFallbackSteps).toEqual([]);
  });

  it('warns on conflicting Karnataka state notifications', () => {
    const route = resolvePdsRoute({
      homeStateId: 'ka',
      destinationStateId: 'ka',
      issueType: 'entitlement_mismatch',
      cardCategory: 'phh',
    });
    expect(route.warnings.some((w) => w.includes('conflicting'))).toBe(true);
    expect(route.entitlementCaveat).toContain('CONFLICTING');
  });
});

describe('evaluateEntitlementSafeguard', () => {
  it('computes central baseline only for AAY and flags shortages carefully', () => {
    const res = evaluateEntitlementSafeguard({
      cardCategory: 'aay',
      receivedKg: '28',
      amountChargedInr: '40',
      stateId: 'mh',
    });
    expect(res.status).toBe('potential_shortage');
    expect(res.expectedCentralKg).toBe(35);
    expect(res.deficitKg).toBe(7);
    expect(res.canClaimShortage).toBe(true);
    expect(res.priceCheckNote).toContain('₹40');
  });

  it('computes PHH baseline per seeded member and excludes unverified state top-ups', () => {
    const res = evaluateEntitlementSafeguard({
      cardCategory: 'phh',
      memberCount: '4',
      receivedKg: '20',
      includeStateTopUpClaim: true,
      stateId: 'ka',
    });
    expect(res.status).toBe('matches_baseline');
    expect(res.expectedCentralKg).toBe(20);
    expect(res.deficitKg).toBe(0);
    expect(res.safeguardMessages.some((m) => m.includes('NOT verified in this tool'))).toBe(true);
  });

  it('refuses to fabricate expected entitlement amounts for non-NFSA or unknown cards', () => {
    const nonNfsa = evaluateEntitlementSafeguard({ cardCategory: 'state_non_nfsa', receivedKg: '10' });
    const unknown = evaluateEntitlementSafeguard({ cardCategory: 'unknown' });
    expect(nonNfsa.status).toBe('unverified_card_category');
    expect(nonNfsa.expectedCentralKg).toBeNull();
    expect(nonNfsa.canClaimShortage).toBe(false);
    expect(unknown.status).toBe('unverified_card_category');
    expect(unknown.expectedCentralKg).toBeNull();
  });

  it('returns invalid_input for out-of-range values', () => {
    const bad = evaluateEntitlementSafeguard({ cardCategory: 'phh', memberCount: '0' });
    expect(bad.status).toBe('invalid_input');
    expect(bad.errors.memberCount).toBeTruthy();
  });
});

describe('checklists, drafts, exports, and correction reports', () => {
  it('sorts required evidence items ahead of optional items', () => {
    const items = buildEvidenceChecklist('portability');
    expect(items.length).toBeGreaterThan(2);
    expect(items[0].required).toBe(true);
  });

  it('builds redacted complaint drafts and detects sensitive inputs', () => {
    const draft = buildComplaintDraft({
      issueType: 'biometric_failure',
      homeStateId: 'up',
      destinationStateId: 'dl',
      cardCategory: 'unknown',
      incidentDate: '2026-12-20',
      shopAreaHint: 'Ward 5 FPS',
      summaryNotes: 'Refused after OTP 445566 and Aadhaar 1234 5678 9012',
      escalationTier: 3,
      checkedEvidenceIds: ['ev-card-category'],
    });
    expect(draft.text).toContain('NOT SUBMITTED');
    expect(draft.text).toContain('Biometric Fallback Request Notes');
    expect(draft.text).toContain('intentionally omitted');
    expect(draft.text).not.toContain('445566');
    expect(draft.text).not.toContain('1234 5678 9012');
    expect(draft.detectedSensitive.length).toBeGreaterThanOrEqual(2);
  });

  it('exports formula-safe CSV and JSON records', () => {
    const { json, csv } = buildFollowUpExports([
      {
        id: 'local-1',
        shortLabel: '=HACK()',
        issueType: 'portability',
        homeStateId: 'br',
        destinationStateId: 'mh',
        cardCategory: 'phh',
        stage: 'draft_prepared',
        incidentDate: '2026-12-20',
        nextActionDate: '',
        offlineReceiptAvailable: true,
        notes: 'Test note',
      },
    ]);
    expect(JSON.parse(json).dataKind).toBe('local_draft_unverified');
    expect(csv).toContain('"\'=HACK()"');
  });

  it('builds redacted zero-PII correction report drafts', () => {
    const res = buildCorrectionDraft({
      reason: 'conflicting_helpline',
      stateId: 'mh',
      sourceId: 'src-nfsa-helplines',
      officialUrl: 'https://nfsa.gov.in/portal/toll_free_no.aspx?foo=bar',
      summary: 'Helpline 1967 failed; my number is 9876543210 for context.',
    });
    expect(res.valid).toBe(true);
    expect(res.draftText).toContain('[REDACTED_PHONE]');
    expect(res.draftText).not.toContain('?foo=bar');
    expect(res.detectedSensitive).toContain('phone number');
  });
});
