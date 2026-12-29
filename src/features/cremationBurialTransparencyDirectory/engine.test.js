import { describe, expect, it } from 'vitest';
import {
  FACILITY_DIRECTORY,
  GUIDE_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  auditSourceCatalog,
  buildCorrectionDraft,
  buildEvidenceChecklist,
  buildJsonExport,
  buildTextExport,
  createFollowUpEntry,
  filterFacilities,
  filterFollowUpLog,
  getDaysSinceVerification,
  getEffectiveFreshnessState,
  resolveComplaintRoute,
} from './engine.js';

describe('freshness and source audit', () => {
  it('promotes verified records older than 180 days to outdated', () => {
    const stale = {
      freshnessState: 'verified',
      lastVerifiedAt: '2026-05-10',
    };
    const fresh = {
      freshnessState: 'verified',
      lastVerifiedAt: '2026-11-22',
    };
    expect(getDaysSinceVerification('2026-05-10', '2026-12-29')).toBeGreaterThan(180);
    expect(getEffectiveFreshnessState(stale, { referenceDate: '2026-12-29' })).toBe('outdated');
    expect(getEffectiveFreshnessState(fresh, { referenceDate: '2026-12-29' })).toBe('verified');
  });

  it('preserves conflict, incomplete, unavailable, and invalid date states', () => {
    expect(getEffectiveFreshnessState({ freshnessState: 'conflict', lastVerifiedAt: '2026-12-01' })).toBe('conflict');
    expect(getEffectiveFreshnessState({ freshnessState: 'incomplete', lastVerifiedAt: '2026-12-01' })).toBe('incomplete');
    expect(getEffectiveFreshnessState({ freshnessState: 'verified', lastVerifiedAt: 'not-a-date' })).toBe('unavailable');
    expect(getEffectiveFreshnessState(null)).toBe('unavailable');
  });

  it('audits all official sources and automatically flags stale UP Jansunwai entry', () => {
    const audit = auditSourceCatalog(OFFICIAL_SOURCES, { referenceDate: GUIDE_META.referenceDate });
    expect(audit.counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(audit.counts.outdated).toBeGreaterThanOrEqual(3);
    expect(audit.counts.conflict).toBeGreaterThanOrEqual(1);
    expect(audit.counts.incomplete).toBeGreaterThanOrEqual(1);
    const jansunwai = audit.sources.find((s) => s.id === 'src_up_jansunwai');
    expect(jansunwai.effectiveState).toBe('outdated');
    expect(jansunwai.safeUrl).toBe('https://jansunwai.up.nic.in/');
  });
});

describe('facility filtering', () => {
  it('returns all facilities with liveStatusAvailable false by default', () => {
    const all = filterFacilities({});
    expect(all.length).toBe(FACILITY_DIRECTORY.length);
    all.forEach((f) => expect(f.liveStatusAvailable).toBe(false));
  });

  it('filters by jurisdiction, ownership, serviceMode, effective status, accessibility, and search', () => {
    expect(filterFacilities({ jurisdictionId: 'dl_mcd' }).every((f) => f.jurisdictionId === 'dl_mcd')).toBe(true);
    expect(filterFacilities({ ownershipType: 'waqf_trust_community' }).length).toBeGreaterThanOrEqual(1);
    expect(filterFacilities({ serviceMode: 'burial_ground' }).length).toBeGreaterThanOrEqual(2);
    expect(filterFacilities({ status: 'conflict' }).some((f) => f.id === 'fac_tn_gcc_sample_conflict')).toBe(true);
    expect(filterFacilities({ status: 'outdated' }).some((f) => f.id === 'fac_up_sample_outdated')).toBe(true);
    expect(filterFacilities({ verifiedAccessibleOnly: true }).length).toBeGreaterThanOrEqual(1);
    expect(filterFacilities({ query: 'cantonment' }).some((f) => f.ownershipType === 'cantonment_board')).toBe(true);
  });

  it('returns empty array when no records match impossible filter combinations', () => {
    expect(filterFacilities({ query: 'zzzz-nonexistent-facility-999' })).toEqual([]);
  });
});

describe('jurisdiction and ownership complaint routing', () => {
  it('overrides municipal routing when facility is inside a notified cantonment', () => {
    const route = resolveComplaintRoute({
      jurisdictionId: 'dl_mcd',
      ownershipType: 'municipal_corporation',
      issueType: 'overcharging_fee_mismatch',
      insideCantonment: true,
    });
    expect(route.effectiveOwnership).toBe('cantonment_board');
    expect(route.liveStatusAvailable).toBe(false);
    expect(route.warnings.some((w) => w.toLowerCase().includes('cantonment'))).toBe(true);
    expect(route.steps[1].safeUrl).toBe('https://cantt.gov.in/');
  });

  it('flags split responsibility for Waqf/trust burial grounds', () => {
    const route = resolveComplaintRoute({
      jurisdictionId: 'national_generic',
      ownershipType: 'waqf_trust_community',
      issueType: 'sanitation_water_safety',
    });
    expect(route.warnings.some((w) => w.toLowerCase().includes('split responsibility'))).toBe(true);
    expect(route.steps[0].safeUrl).toBe('https://waqf.gov.in/');
  });

  it('warns for PPP contracted operators and rural Gram Panchayat jurisdiction', () => {
    const pppRoute = resolveComplaintRoute({
      jurisdictionId: 'mh_bmc',
      ownershipType: 'ppp_or_joint_operator',
      issueType: 'accessibility_failure',
    });
    expect(pppRoute.warnings.some((w) => w.toLowerCase().includes('contracted operator'))).toBe(true);

    const ruralRoute = resolveComplaintRoute({
      jurisdictionId: 'up_state',
      ownershipType: 'gram_panchayat',
      issueType: 'service_unavailability_or_delay',
    });
    expect(ruralRoute.warnings.some((w) => w.toLowerCase().includes('rural jurisdiction'))).toBe(true);
    expect(ruralRoute.warnings.some((w) => w.includes('[OUTDATED]'))).toBe(true);
  });

  it('surfaces conflict and incomplete notices accurately', () => {
    const gcc = resolveComplaintRoute({ jurisdictionId: 'tn_gcc' });
    expect(gcc.warnings.some((w) => w.includes('[CONFLICT]'))).toBe(true);
    const rj = resolveComplaintRoute({ jurisdictionId: 'rj_state' });
    expect(rj.warnings.some((w) => w.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('falls back safely to national_generic for unknown jurisdiction IDs', () => {
    const fallback = resolveComplaintRoute({ jurisdictionId: 'unknown_city' });
    expect(fallback.profile.id).toBe('national_generic');
    expect(fallback.steps.length).toBe(4);
  });
});

describe('adaptive evidence checklist', () => {
  it('branches cleanly for unnatural death, BPL waiver, and escalation flags', () => {
    const base = buildEvidenceChecklist({ issueType: 'service_unavailability_or_delay' }).map((i) => i.id);
    expect(base).toContain('doc_mccd');
    expect(base).not.toContain('doc_police_noc');
    expect(base).not.toContain('doc_bpl_card_note');
    expect(base).not.toContain('doc_previous_complaint');

    const full = buildEvidenceChecklist({
      issueType: 'overcharging_fee_mismatch',
      unnaturalDeath: true,
      bplWaiver: true,
      isEscalation: true,
    }).map((i) => i.id);
    expect(full).toContain('doc_police_noc');
    expect(full).toContain('doc_bpl_card_note');
    expect(full).toContain('doc_fee_receipt');
    expect(full).toContain('doc_previous_complaint');
  });
});

describe('follow-up logs, correction drafts, and exports', () => {
  it('creates redacted local follow-up entries and rejects invalid input or uploads', () => {
    const bad = createFollowUpEntry({ date: 'bad', facilityLabel: 'A', category: 'invalid', note: 'short' });
    expect(bad.ok).toBe(false);
    expect(bad.errors.date).toBeTruthy();
    expect(bad.errors.facilityLabel).toBeTruthy();
    expect(bad.errors.category).toBeTruthy();
    expect(bad.errors.note).toBeTruthy();

    const blocked = createFollowUpEntry({
      date: '2026-12-20',
      facilityLabel: 'North Ghat',
      category: 'overcharging_fee_mismatch',
      note: 'Fee board was missing during visit.',
      photo: 'data:image/png;base64,abc',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.errors._uploads).toBeTruthy();

    const good = createFollowUpEntry({
      date: '2026-12-20',
      facilityLabel: 'North Ghat',
      category: 'overcharging_fee_mismatch',
      note: 'Called 9876543210 about missing board; receipt no. 123456 refused.',
    });
    expect(good.ok).toBe(true);
    expect(good.redactedFields).toContain('note');
    expect(good.entry.isOfficialLiveStatus).toBe(false);
    expect(good.entry.note).not.toContain('9876543210');

    expect(filterFollowUpLog([good.entry], { category: 'overcharging_fee_mismatch' }).length).toBe(1);
    expect(filterFollowUpLog([good.entry], { query: 'missing' }).length).toBe(1);
    expect(filterFollowUpLog([good.entry], { category: 'accessibility_failure' }).length).toBe(0);

    const txt = buildTextExport([good.entry]);
    expect(txt).toContain('NOT official government status');
    const json = JSON.parse(buildJsonExport([good.entry]));
    expect(json.liveStatusAvailable).toBe(false);
    expect(json.entries[0].isOfficialLiveStatus).toBe(false);
  });

  it('builds unsent redacted correction drafts and rejects non-official proof URLs', () => {
    const badUrl = buildCorrectionDraft({
      facilityLabel: 'Zone 2 Ghat',
      correctionType: 'wrong_fee',
      proofUrl: 'http://unofficial.example.com/notice',
      details: 'Fee circular changed on municipal site recently.',
    });
    expect(badUrl.ok).toBe(false);
    expect(badUrl.errors.proofUrl).toBeTruthy();

    const valid = buildCorrectionDraft({
      facilityLabel: 'Zone 2 Ghat',
      correctionType: 'wrong_fee',
      proofUrl: 'https://mcdonline.nic.in/portal/cremationDetails?utm=secret',
      details: 'Updated notice on portal differs; contact email test@example.org removed.',
    });
    expect(valid.ok).toBe(true);
    expect(valid.draft.submitted).toBe(false);
    expect(valid.draft.proofUrl).toBe('https://mcdonline.nic.in/portal/cremationDetails');
    expect(valid.draft.plainText).toContain('NOT SUBMITTED');
    expect(valid.draft.plainText).not.toContain('test@example.org');
  });
});
