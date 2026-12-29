import { beforeEach, describe, expect, it } from 'vitest';
import {
  auditSourceFreshness,
  buildChildProtectionPlan,
  buildRedactedExportSummary,
  computeChecklistProgress,
  filterSources,
  getEnrichedSources,
  resolveEffectiveStatus,
  validateAdminDraftJson,
} from './engine.js';
import {
  STORAGE_KEY,
  clearAllWorkspaceData,
  hasPersistenceOptIn,
  loadWorkspaceState,
  saveWorkspaceState,
  setPersistenceOptIn,
} from './storage.js';

describe('routing, freshness audit, and state variations', () => {
  it('promotes stale verified records (>180 days) automatically', () => {
    expect(
      resolveEffectiveStatus({ dataStatus: 'verified', lastVerifiedDate: '2026-03-10' }, '2026-12-29')
    ).toBe('stale');
    expect(
      resolveEffectiveStatus({ dataStatus: 'verified', lastVerifiedDate: '2026-12-01' }, '2026-12-29')
    ).toBe('verified');
    expect(
      resolveEffectiveStatus({ dataStatus: 'conflicting', lastVerifiedDate: '2026-12-29' }, '2026-12-29')
    ).toBe('conflicting');
  });

  it('audits catalog freshness including explicit edge-case statuses', () => {
    const audit = auditSourceFreshness();
    expect(audit.counts.total).toBeGreaterThanOrEqual(15);
    expect(audit.counts.verified).toBeGreaterThan(0);
    expect(audit.counts.autoPromotedStale).toBeGreaterThanOrEqual(1);
    expect(audit.counts.conflicting).toBeGreaterThanOrEqual(1);
    expect(audit.counts.expired).toBeGreaterThanOrEqual(2);
    expect(audit.counts.unavailable).toBeGreaterThanOrEqual(3);
    expect(audit.counts.missing).toBeGreaterThanOrEqual(1);
    expect(audit.counts.rejectedUrls).toBe(0);
  });

  it('routes missing-child, railway, and cyber situations to the right official channels', () => {
    const missing = buildChildProtectionPlan({
      situation: 'missing_child_urgent',
      urgency: 'immediate_danger',
      reporterRole: 'parent_or_guardian',
      stateId: 'maharashtra',
    });
    expect(missing.ok).toBe(true);
    expect(missing.priorityBand).toBe('IMMEDIATE_EMERGENCY');
    expect(missing.immediateHelplines.map((h) => h.number)).toEqual(expect.arrayContaining(['112', '1098']));
    expect(missing.primaryActions.some((a) => a.title.toLowerCase().includes('fir'))).toBe(true);

    const railway = buildChildProtectionPlan({
      situation: 'railway_station_or_train',
      urgency: 'urgent_same_day',
      reporterRole: 'bystander_or_citizen',
      stateId: 'karnataka',
    });
    expect(railway.ok).toBe(true);
    expect(railway.immediateHelplines.map((h) => h.number)).toContain('139');

    const cyber = buildChildProtectionPlan({
      situation: 'online_child_safety_csam',
      urgency: 'urgent_same_day',
      reporterRole: 'child_seeking_help',
      stateId: 'tamil_nadu',
    });
    expect(cyber.ok).toBe(true);
    expect(cyber.immediateHelplines.map((h) => h.number)).toContain('1930');
    expect(cyber.roleNote).toContain('not in trouble');
  });

  it('discloses stale, conflicting, unavailable, and missing state gaps transparently', () => {
    const kerala = buildChildProtectionPlan({
      situation: 'cwc_dcpu_care_guidance',
      urgency: 'non_emergency_guidance',
      reporterRole: 'bystander_or_citizen',
      stateId: 'kerala',
    });
    expect(kerala.transparencyFlags.some((f) => f.status === 'stale')).toBe(true);

    const delhi = buildChildProtectionPlan({
      situation: 'cwc_dcpu_care_guidance',
      urgency: 'non_emergency_guidance',
      reporterRole: 'bystander_or_citizen',
      stateId: 'delhi_nct',
    });
    expect(delhi.transparencyFlags.some((f) => f.status === 'conflicting')).toBe(true);

    const up = buildChildProtectionPlan({
      situation: 'cwc_dcpu_care_guidance',
      urgency: 'non_emergency_guidance',
      reporterRole: 'bystander_or_citizen',
      stateId: 'uttar_pradesh',
    });
    expect(up.transparencyFlags.some((f) => f.status === 'unavailable')).toBe(true);

    const fallback = buildChildProtectionPlan({
      situation: 'cwc_dcpu_care_guidance',
      urgency: 'non_emergency_guidance',
      reporterRole: 'bystander_or_citizen',
      stateId: 'other_state_ut',
    });
    expect(fallback.transparencyFlags.some((f) => f.status === 'missing')).toBe(true);
    expect(fallback.stateProfile.localNote).toContain('MISSING');
  });

  it('returns validation errors on invalid routing input', () => {
    const invalid = buildChildProtectionPlan({ situation: 'bad', urgency: 'bad', reporterRole: 'bad', stateId: 'bad' });
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.situation).toBeTruthy();
  });

  it('filters directory sources and builds redacted JSON checklist export', () => {
    const enriched = getEnrichedSources();
    expect(filterSources(enriched, { query: '1930' }).length).toBe(1);
    expect(filterSources(enriched, { status: 'conflicting' }).length).toBeGreaterThanOrEqual(1);
    expect(filterSources(enriched, { query: 'nonexistent-xyz-token' })).toEqual([]);

    const plan = buildChildProtectionPlan({
      situation: 'missing_child_urgent',
      urgency: 'immediate_danger',
      reporterRole: 'parent_or_guardian',
      stateId: 'maharashtra',
    });
    const checked = { [plan.checklist[0].id]: true };
    expect(computeChecklistProgress(plan.checklist, checked).completed).toBe(1);
    const exported = buildRedactedExportSummary(plan, checked);
    expect(exported.checkedItemIds).toEqual([plan.checklist[0].id]);
    expect(exported.disclaimer).toContain('NOT a government agency');
    expect(exported.childName).toBeUndefined();
  });
});

describe('admin draft validation and privacy-first storage', () => {
  beforeEach(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage?.clear();
      window.localStorage?.clear();
    }
    clearAllWorkspaceData();
  });

  it('rejects bad JSON, disallowed child keys, and non-gov URLs in admin validator', () => {
    expect(validateAdminDraftJson('{bad').ok).toBe(false);
    expect(
      validateAdminDraftJson(JSON.stringify({ id: 'src-x', childName: 'secret' })).ok
    ).toBe(false);
    expect(
      validateAdminDraftJson(JSON.stringify({
        id: 'src-fake-url',
        title: 'Fake',
        authority: 'Auth',
        jurisdiction: 'India',
        category: 'state_department',
        url: 'https://example.org/portal',
        dataStatus: 'verified',
        lastVerifiedDate: '2026-12-29',
        summary: 'Test',
      })).ok
    ).toBe(false);

    const ok = validateAdminDraftJson(JSON.stringify({
      id: 'src-valid-pr',
      title: 'Official Test',
      authority: 'MWCD',
      jurisdiction: 'All India',
      category: 'missing_child_portal',
      url: 'https://missionvatsalya.wcd.gov.in/?ref=123',
      helpline: '1098',
      dataStatus: 'verified',
      lastVerifiedDate: '2026-12-29',
      summary: 'Valid source record.',
    }));
    expect(ok.ok).toBe(true);
    expect(ok.sanitized.url).toBe('https://missionvatsalya.wcd.gov.in/');
  });

  it('defaults to session-only storage and clears everything on purge', () => {
    expect(hasPersistenceOptIn()).toBe(false);
    saveWorkspaceState({ stateId: 'kerala', childName: 'DROP_ME', checkedIds: ['chk-last-seen'] });
    const loaded = loadWorkspaceState();
    expect(loaded.ok).toBe(true);
    expect(loaded.state.stateId).toBe('kerala');
    expect(loaded.state.childName).toBeUndefined();
    if (typeof window !== 'undefined' && window.localStorage) {
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
      setPersistenceOptIn(true);
      saveWorkspaceState({ stateId: 'karnataka', checkedIds: [] });
      expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();
      clearAllWorkspaceData();
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    }
  });
});
