import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  OFFICIAL_SOURCES,
  PROVIDER_DIRECTORY,
} from './catalog.js';
import {
  buildChecklistExport,
  buildCommunityReportDraft,
  buildSafeLostFoundDraft,
  computeDirectoryHealth,
  daysBetweenIso,
  evaluateCapacityStatus,
  evaluateFreshness,
  filterOfficialSources,
  filterProviders,
} from './engine.js';
import { STORAGE_KEY, clearDraft, loadDraft, saveDraft } from './storage.js';

function createMockStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map.entries()),
  };
}

describe('shelterPetReunificationDirectory engine', () => {
  it('computes days and expires verified records older than 180 days to outdated', () => {
    expect(daysBetweenIso('2026-12-20', '2026-12-30')).toBe(10);
    const fresh = evaluateFreshness(
      { lastVerifiedAt: '2026-12-20', freshnessState: 'verified' },
      CATALOG_REFERENCE_DATE,
    );
    expect(fresh.effectiveState).toBe('verified');
    expect(fresh.isExpired).toBe(false);

    const stale = evaluateFreshness(
      { lastVerifiedAt: '2025-11-10', freshnessState: 'verified' },
      CATALOG_REFERENCE_DATE,
    );
    expect(stale.effectiveState).toBe('outdated');
    expect(stale.isExpired).toBe(true);
  });

  it('downgrades stale reported capacity snapshots without fabricating live counts', () => {
    const staleCapacity = evaluateCapacityStatus(
      {
        capacityState: 'reported_available',
        lastUpdatedAt: '2025-11-12',
        updateStatusNote: '10 bays open',
      },
      CATALOG_REFERENCE_DATE,
    );
    expect(staleCapacity.effectiveCapacityState).toBe('outdated');
    expect(staleCapacity.note).toContain('older than 180 days');
  });

  it('filters providers by state, verification tier, species, freshness, and query', () => {
    const unconfirmed = filterProviders(PROVIDER_DIRECTORY, {
      verificationTier: 'unconfirmed_community',
    });
    expect(unconfirmed.length).toBeGreaterThanOrEqual(2);
    expect(unconfirmed.every((p) => p.verificationTier === 'unconfirmed_community')).toBe(true);

    const keralaOnly = filterProviders(PROVIDER_DIRECTORY, {
      stateId: 'kerala',
      includeNational: false,
    });
    expect(keralaOnly.every((p) => p.stateId === 'kerala')).toBe(true);

    const keralaWithNational = filterProviders(PROVIDER_DIRECTORY, {
      stateId: 'kerala',
      includeNational: true,
    });
    expect(keralaWithNational.length).toBeGreaterThan(keralaOnly.length);

    const outdated = filterProviders(PROVIDER_DIRECTORY, { freshnessState: 'outdated' });
    expect(outdated.length).toBeGreaterThanOrEqual(1);

    const cats = filterProviders(PROVIDER_DIRECTORY, { species: 'cats' });
    expect(cats.every((p) => p.petPolicy.acceptedSpecies.includes('cats'))).toBe(true);

    const byQuery = filterProviders(PROVIDER_DIRECTORY, { searchQuery: '1962' });
    expect(byQuery.length).toBeGreaterThanOrEqual(1);
  });

  it('computes accurate directory health counts across tiers and freshness states', () => {
    const health = computeDirectoryHealth(PROVIDER_DIRECTORY, CATALOG_REFERENCE_DATE);
    expect(health.total).toBe(PROVIDER_DIRECTORY.length);
    expect(health.official + health.demo + health.unconfirmed).toBe(health.total);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
  });

  it('filters official authorities by category and search text', () => {
    const vet = filterOfficialSources(OFFICIAL_SOURCES, { category: 'veterinary' });
    expect(vet.length).toBeGreaterThanOrEqual(4);
    expect(vet.every((s) => s.category === 'veterinary')).toBe(true);

    const awbi = filterOfficialSources(OFFICIAL_SOURCES, { searchQuery: 'AWBI' });
    expect(awbi.some((s) => s.id === 'src_awbi')).toBe(true);
  });

  it('builds redacted unsent lost/found summary drafts and blocks missing consent', () => {
    const blocked = buildSafeLostFoundDraft({
      status: 'lost',
      species: 'dogs',
      coarseArea: 'East Ward',
      description: 'Medium brown dog wearing plain harness',
      authorizationConfirmed: false,
    });
    expect(blocked.ok).toBe(false);

    const built = buildSafeLostFoundDraft({
      status: 'found',
      species: 'cats',
      coarseArea: 'West Ward, Flat 4B, 12.9716, 77.5946',
      dateSeen: '2026-12-29',
      description: 'Owner: John Doe, phone 9876543210, grey tabby seen near bus stand.',
      authorizationConfirmed: true,
    });
    expect(built.ok).toBe(true);
    expect(built.transmitted).toBe(false);
    expect(built.redactionApplied).toBe(true);
    expect(built.draftText).toContain('[UNCONFIRMED]');
    expect(built.draftText).not.toContain('9876543210');
    expect(built.draftText).not.toContain('John Doe');
    expect(built.draftText).not.toContain('Flat 4B');
    expect(built.draftText).not.toContain('12.9716');
  });

  it('builds unsent [UNCONFIRMED] community report drafts with upload stripping and redaction', () => {
    const res = buildCommunityReportDraft({
      reportType: 'temporary_boarding_lead',
      coarseArea: 'North District Zone',
      sourceUrl: 'https://awbi.gov.in/?tracking=1',
      summary: 'Temporary crates reported by Caregiver: Meera Nair, contact 9988776655 at Door 7.',
      privacyConfirmed: true,
      petPhoto: 'data:image/png;base64,fake',
    });
    expect(res.ok).toBe(true);
    expect(res.draft.verificationTier).toBe('unconfirmed_community');
    expect(res.draft.badgeCode).toBe('[UNCONFIRMED]');
    expect(res.draft.transmitted).toBe(false);
    expect(res.draft.sourceUrl).toBe('https://awbi.gov.in/');
    expect(res.draft.redactionApplied).toBe(true);
    expect(res.draft.summary).not.toContain('Meera Nair');
    expect(res.draft.summary).not.toContain('9988776655');
    expect(res.draft.summary).not.toContain('Door 7');
    expect('petPhoto' in res.draft).toBe(false);
  });

  it('exports redacted checklist in txt and json formats', () => {
    const txt = buildChecklistExport(
      { lang: 'en', checkedIds: ['chk_carrier'], note: 'Call 9876543210 microchip: 123456789012' },
      'txt',
    );
    expect(txt).toContain('[x] Secure leash');
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('123456789012');

    const json = JSON.parse(
      buildChecklistExport(
        { lang: 'hi', checkedIds: ['chk_food_water'], note: 'Owner: Test User' },
        'json',
      ),
    );
    expect(json.language).toBe('hi');
    expect(json.transmitted).toBe(false);
    expect(json.redactedNote).not.toContain('Test User');
  });

  it('enforces consent-gated localStorage saving, redaction, and wipe', () => {
    const store = createMockStorage();

    const denied = saveDraft({ checkedIds: ['chk_carrier'], checklistNote: 'hello' }, { consent: false, storageOverride: store });
    expect(denied.saved).toBe(false);
    expect(store.getItem(STORAGE_KEY)).toBe(null);

    const saved = saveDraft(
      { checkedIds: ['chk_carrier'], checklistNote: 'Owner: Amit, phone 9876543210', photo: 'bad' },
      { consent: true, storageOverride: store },
    );
    expect(saved.saved).toBe(true);
    expect(store.getItem(STORAGE_KEY)).not.toContain('9876543210');
    expect(store.getItem(STORAGE_KEY)).not.toContain('Amit');
    expect(store.getItem(STORAGE_KEY)).not.toContain('photo');

    const loaded = loadDraft(store);
    expect(loaded.consent).toBe(true);
    expect(loaded.checkedIds).toEqual(['chk_carrier']);

    clearDraft(store);
    expect(store.getItem(STORAGE_KEY)).toBe(null);
    expect(loadDraft(store)).toBe(null);
  });
});
