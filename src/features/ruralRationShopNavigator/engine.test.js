import { describe, expect, it } from 'vitest';
import {
  EVIDENCE_CHECKLIST,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  RURAL_SHOP_SNAPSHOTS,
  STATE_PROFILES,
} from './data.js';
import {
  buildComplaintDraft,
  classifyFreshness,
  detectSensitiveData,
  evaluateEvidenceReadiness,
  filterChecklist,
  filterOfficialSources,
  filterShopSnapshots,
  getDistrictsForState,
  isSafeHttpsUrl,
  redactSensitiveText,
  resolveEscalationLadder,
  resolveJurisdictionContext,
  summarizeBoardDisclosure,
  validateComplaintInput,
} from './engine.js';

const NOW = '2026-12-30';

describe('ruralRationShopNavigator data invariants', () => {
  it('uses only safe HTTPS URLs and valid non-future lastVerified dates across official sources', () => {
    for (const source of OFFICIAL_SOURCES) {
      expect(isSafeHttpsUrl(source.url)).toBe(true);
      expect(source.publisher.length).toBeGreaterThan(5);
      expect(source.jurisdictionLevel.length).toBeGreaterThan(3);
      if (source.lastVerified !== null) {
        const result = classifyFreshness(source.lastVerified, {
          now: NOW,
          qualityOverride: source.qualityOverride,
        });
        expect(result.status).not.toBe('invalid');
      }
    }
  });

  it('never embeds phone numbers or Aadhaar-like digits inside illustrative shop snapshots', () => {
    for (const shop of RURAL_SHOP_SNAPSHOTS) {
      expect(shop.recordType).toBe('illustrative_snapshot');
      expect(STATE_PROFILES[shop.stateCode]).toBeDefined();
      expect(shop.responsibleSupplyOffice.officePhone).toBeNull();
      expect(shop.responsibleSupplyOffice.officeAddress).toBeNull();
      expect(detectSensitiveData(shop.notes)).toEqual([]);
    }
  });
});

describe('classifyFreshness', () => {
  it('classifies fresh, aging, stale, missing, unavailable, incomplete, and invalid dates', () => {
    expect(classifyFreshness('2026-12-30', { now: NOW }).status).toBe('fresh');
    expect(classifyFreshness('2026-12-22', { now: NOW }).status).toBe('fresh');
    expect(classifyFreshness('2026-09-10', { now: NOW }).status).toBe('aging');
    expect(classifyFreshness('2025-06-15', { now: NOW }).status).toBe('stale');
    expect(classifyFreshness('2025-06-15', { now: NOW }).needsRecheck).toBe(true);
    expect(classifyFreshness(null, { now: NOW }).status).toBe('missing');
    expect(classifyFreshness('2026-12-01', { now: NOW, disclosureStatus: 'missing' }).status).toBe(
      'missing',
    );
    expect(classifyFreshness(null, { now: NOW, qualityOverride: 'unavailable' }).status).toBe(
      'unavailable',
    );
    expect(classifyFreshness(null, { now: NOW, disclosureStatus: 'unavailable' }).status).toBe(
      'unavailable',
    );
    expect(classifyFreshness(null, { now: NOW, qualityOverride: 'incomplete' }).status).toBe(
      'incomplete',
    );
    expect(classifyFreshness('2027-01-01', { now: NOW }).status).toBe('invalid');
    expect(classifyFreshness('2026-02-30', { now: NOW }).status).toBe('invalid');
  });
});

describe('district and shop resolution', () => {
  it('filters districts and shop snapshots accurately', () => {
    expect(getDistrictsForState('UP')).toEqual(['Lucknow', 'Varanasi']);
    expect(filterShopSnapshots(RURAL_SHOP_SNAPSHOTS, { stateCode: 'BR' })).toHaveLength(1);
    expect(
      filterShopSnapshots(RURAL_SHOP_SNAPSHOTS, { searchQuery: 'sarojini' }).map((s) => s.id),
    ).toEqual(['up-lko-sarojini-401']);
    expect(filterShopSnapshots(RURAL_SHOP_SNAPSHOTS, { searchQuery: 'nonexistent-xyz' })).toEqual(
      [],
    );
  });

  it('handles unlisted districts without fabricating local shop or office details', () => {
    const ctx = resolveJurisdictionContext(
      { stateCode: 'BR', customDistrict: 'Supaul' },
      { now: NOW },
    );
    expect(ctx.hasState).toBe(true);
    expect(ctx.hasUnlistedDistrict).toBe(true);
    expect(ctx.shop).toBeNull();
    expect(ctx.offices.officeVerified).toBe(false);
    expect(ctx.offices.block).toContain('local office not listed');
    expect(ctx.jurisdictionLabel).toBe('Bihar · Supaul');
  });

  it('summarizes complete, partial, missing, and unavailable board disclosures', () => {
    const complete = RURAL_SHOP_SNAPSHOTS.find((s) => s.id === 'br-muz-kanti-r14');
    const stalePartial = RURAL_SHOP_SNAPSHOTS.find((s) => s.id === 'up-lko-sarojini-401');
    const missing = RURAL_SHOP_SNAPSHOTS.find((s) => s.id === 'up-vns-kashi-r22');
    const unavailable = RURAL_SHOP_SNAPSHOTS.find((s) => s.id === 'od-kor-pottangi-r07');

    expect(summarizeBoardDisclosure(complete).status).toBe('complete');
    expect(summarizeBoardDisclosure(complete).presentCount).toBe(5);
    expect(summarizeBoardDisclosure(stalePartial).status).toBe('partial');
    expect(summarizeBoardDisclosure(stalePartial).missingCount).toBe(2);
    expect(summarizeBoardDisclosure(missing).status).toBe('missing');
    expect(summarizeBoardDisclosure(unavailable).status).toBe('unavailable');
  });

  it('filters official sources by central, selected state, and attention needed', () => {
    const central = filterOfficialSources(OFFICIAL_SOURCES, { filterMode: 'central', now: NOW });
    expect(central.every((s) => s.stateCode === 'CENTRAL')).toBe(true);

    const bihar = filterOfficialSources(OFFICIAL_SOURCES, {
      filterMode: 'state',
      stateCode: 'BR',
      now: NOW,
    });
    expect(bihar.map((s) => s.id)).toEqual(['br-epos']);

    const attention = filterOfficialSources(OFFICIAL_SOURCES, {
      filterMode: 'attention',
      now: NOW,
    });
    expect(attention.map((s) => s.id)).toEqual(
      expect.arrayContaining(['dfpd-central', 'rj-food', 'dl-nfs', 'wb-food', 'od-smartpds']),
    );
  });
});

describe('checklist, privacy, validation, and complaint draft', () => {
  it('filters checklist items and evaluates core readiness', () => {
    expect(filterChecklist(EVIDENCE_CHECKLIST, 'privacy').length).toBeGreaterThan(0);
    const coreIds = EVIDENCE_CHECKLIST.filter((i) => i.required).map((i) => i.id);
    expect(evaluateEvidenceReadiness({}, EVIDENCE_CHECKLIST).readyForDraft).toBe(false);
    const checked = Object.fromEntries(coreIds.map((id) => [id, true]));
    const ready = evaluateEvidenceReadiness(checked, EVIDENCE_CHECKLIST);
    expect(ready.readyForDraft).toBe(true);
    expect(ready.missingRequired).toHaveLength(0);
  });

  it('blocks or redacts Aadhaar, phone, PAN, email, OTP, and ration card identifiers', () => {
    const sensitive =
      'Aadhaar 1234 5678 9012, phone 9876543210, email test@example.org, PAN ABCDE1234F, OTP: 482910, Ration Card No: BR1234567890';
    const findings = detectSensitiveData(sensitive);
    expect(findings.length).toBeGreaterThanOrEqual(5);

    const result = redactSensitiveText(sensitive);
    expect(result.sanitized).not.toContain('1234 5678 9012');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('test@example.org');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('482910');
    expect(result.sanitized).not.toContain('BR1234567890');
    expect(result.redactions).toEqual(
      expect.arrayContaining(['aadhaar', 'phone', 'email', 'pan', 'credential', 'ration_card']),
    );
  });

  it('validates complaint inputs and rejects PII in shop code, future dates, and long notes', () => {
    expect(validateComplaintInput({}, { now: NOW }).valid).toBe(false);
    const bad = validateComplaintInput(
      {
        stateCode: 'BR',
        district: 'M',
        fpsCode: '9876543210',
        visitDate: '2027-01-10',
        issueCategory: 'unknown',
        boardObserved: 'bad',
        summary: 'a'.repeat(501),
      },
      { now: NOW },
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.district).toBeDefined();
    expect(bad.errors.fpsCode).toBeDefined();
    expect(bad.errors.visitDate).toBeDefined();
    expect(bad.errors.issueCategory).toBeDefined();
    expect(bad.errors.boardObserved).toBeDefined();
    expect(bad.errors.summary).toBeDefined();
  });

  it('builds complaint drafts with stale warnings, redactions, and no outcome guarantees', () => {
    const staleCtx = resolveJurisdictionContext(
      { stateCode: 'UP', district: 'Lucknow', shopId: 'up-lko-sarojini-401' },
      { now: NOW },
    );
    const result = buildComplaintDraft(
      {
        stateCode: 'UP',
        district: 'Lucknow',
        blockOrVillage: 'Sarojini Nagar',
        fpsCode: 'UP-FPS-401-LKO',
        visitDate: '2026-12-28',
        issueCategory: 'stock_unavailable',
        boardObserved: 'displayed_stale',
        summary: 'Shop refused rice. Contact 9876543210 for callback.',
      },
      staleCtx,
      {
        checkedEvidence: { 'ev-visit-datetime': true, 'ev-board-check': true },
        now: NOW,
      },
    );

    expect(result.valid).toBe(true);
    expect(result.redactions).toContain('phone');
    expect(result.draftText).not.toContain('9876543210');
    expect(result.draftText).toContain('[REDACTED-PHONE]');
    expect(result.draftText).toContain('stale');
    expect(result.draftText).toContain('https://fcs.up.gov.in/');
    expect(result.draftText).toContain('does not guarantee');
    expect(result.draftText).toContain(NAVIGATOR_META.nationalHelpline);
  });

  it('suggests the right NFSA escalation starting tier per issue category', () => {
    const ctx = resolveJurisdictionContext({ stateCode: 'BR', district: 'Muzaffarpur' }, { now: NOW });
    const ladder = resolveEscalationLadder(ctx, 'portal_mismatch_or_unavailable');
    const recommended = ladder.find((s) => s.isRecommendedStart);
    expect(recommended.id).toBe('district_dgro');
    expect(recommended.statutoryRef).toContain('Section 15');
  });

  it('validates safe HTTPS URLs strictly', () => {
    expect(isSafeHttpsUrl('https://nfsa.gov.in/')).toBe(true);
    expect(isSafeHttpsUrl('http://nfsa.gov.in/')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('not-a-url')).toBe(false);
  });
});
