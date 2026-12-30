import { describe, expect, it } from 'vitest';
import { INITIAL_ASSETS } from './catalog.js';
import {
  buildDedupKey,
  buildRepairReportText,
  detectSensitiveText,
  findDuplicateAssets,
  getProvenanceFreshness,
  indexProvenanceAssets,
  mergeDuplicateAssets,
  redactSensitiveText,
  resolveOwnershipRouting,
  sanitizeLocation,
  validateSourceUrl,
} from './engine.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
  STORAGE_KEY,
  upsertReportByDedupKey,
} from './storage.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

describe('duplicate asset detection and reconciliation', () => {
  it('flags exact asset code duplicates regardless of punctuation or casing', () => {
    const matches = findDuplicateAssets(
      {
        assetCode: 'ref up fat hp 01',
        name: 'Different label',
        state: 'Uttar Pradesh',
        district: 'Fatehpur',
      },
      INITIAL_ASSETS
    );
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].existingId).toBe('asset-up-fat-hp01');
    expect(matches[0].reasons).toContain('exact-asset-code');
    expect(matches[0].confidence).toBe('high');
  });

  it('flags normalized name and landmark duplicates in the same Gram Panchayat', () => {
    const matches = findDuplicateAssets(
      {
        assetCode: 'NEW-01',
        name: 'Primary School Handpump Gate',
        assetType: 'handpump-im2',
        state: 'Uttar Pradesh',
        district: 'Fatehpur',
        gramPanchayat: 'Example GP A',
        landmark: 'Outside public primary school',
      },
      INITIAL_ASSETS
    );
    expect(matches.some((m) => m.existingId === 'asset-up-fat-hp01' && m.reasons.includes('similar-landmark-in-same-gp'))).toBe(true);
  });

  it('flags nearby same-type assets by geospatial proximity', () => {
    const matches = findDuplicateAssets(
      {
        assetCode: 'OTHER-TAG',
        name: 'Unnamed pump',
        assetType: 'handpump-im2',
        state: 'Uttar Pradesh',
        district: 'Fatehpur',
        coordinates: { lat: 25.7804, lng: 81.1103 },
      },
      INITIAL_ASSETS
    );
    expect(matches.some((m) => m.existingId === 'asset-up-fat-hp01' && m.reasons.includes('nearby-coordinates'))).toBe(true);
  });

  it('does NOT flag identically named assets located in different districts', () => {
    const matches = findDuplicateAssets(
      {
        assetCode: 'NEW-UNRELATED',
        name: 'Primary School Junction Handpump',
        assetType: 'handpump-im2',
        state: 'Uttar Pradesh',
        district: 'Varanasi',
        gramPanchayat: 'Different GP',
        landmark: 'Outside public primary school gate',
        coordinates: { lat: 25.31, lng: 82.97 },
      },
      INITIAL_ASSETS
    );
    expect(matches).toEqual([]);
  });

  it('detects ownership conflict between duplicate records and escalates merged state to disputed', () => {
    const primary = INITIAL_ASSETS.find((item) => item.id === 'asset-up-fat-hp01');
    const duplicate = {
      ...primary,
      id: 'asset-dup-phed',
      primaryDepartmentId: 'dept-phed-rwss',
      candidateDepartmentIds: ['dept-phed-rwss'],
      activeIssueFlags: ['contaminated'],
      provenance: { ...primary.provenance, recordId: 'prov-dup-phed' },
    };

    const matches = findDuplicateAssets(duplicate, [primary]);
    expect(matches[0].ownershipConflict).toBe(true);

    const merged = mergeDuplicateAssets(primary, duplicate);
    expect(merged.ownershipState).toBe('disputed');
    expect(merged.primaryDepartmentId).toBeNull();
    expect(merged.candidateDepartmentIds).toEqual(expect.arrayContaining(['dept-gp-vwsc', 'dept-phed-rwss']));
    expect(merged.activeIssueFlags).toContain('contaminated');
    expect(merged.provenanceHistory).toHaveLength(2);
    expect(merged.mergedFromIds).toContain('asset-dup-phed');
  });
});

describe('uncertain ownership routing', () => {
  it('requires custody confirmation and lists multiple candidate agencies for disputed assets', () => {
    const disputedAsset = INITIAL_ASSETS.find((item) => item.id === 'asset-up-sit-hp02');
    const routing = resolveOwnershipRouting(disputedAsset);

    expect(routing.ownershipState).toBe('disputed');
    expect(routing.requiresCustodyConfirmation).toBe(true);
    expect(routing.primaryDepartment).toBeNull();
    expect(routing.candidateDepartments.length).toBeGreaterThanOrEqual(2);
    expect(routing.custodyChecklist.length).toBeGreaterThanOrEqual(2);

    const text = buildRepairReportText(
      {
        dedupKey: 'rwr-12345678',
        localStatus: 'Queued offline',
        category: 'non-functional',
        observedDate: '2026-12-30',
        assetName: disputedAsset.name,
        assetCode: disputedAsset.assetCode,
        state: disputedAsset.state,
        district: disputedAsset.district,
        block: disputedAsset.block,
        gramPanchayat: disputedAsset.gramPanchayat,
        landmark: disputedAsset.landmark,
        location: sanitizeLocation(disputedAsset.coordinates, 'block-village'),
        description: 'No water yield for 4 days.',
      },
      routing
    );
    expect(text).toContain('Custody clarification requested');
    expect(text).toContain('Unconfirmed');
  });

  it('downgrades a confirmed asset with missing primaryDepartmentId to uncertain', () => {
    const routing = resolveOwnershipRouting({
      state: 'Karnataka',
      ownershipState: 'confirmed',
      primaryDepartmentId: null,
      candidateDepartmentIds: ['dept-gp-vwsc', 'dept-phed-rwss'],
    });
    expect(routing.ownershipState).toBe('uncertain');
    expect(routing.requiresCustodyConfirmation).toBe(true);
  });

  it('routes confirmed assets directly to the mapped primary department', () => {
    const confirmedAsset = INITIAL_ASSETS.find((item) => item.id === 'asset-up-fat-hp01');
    const routing = resolveOwnershipRouting(confirmedAsset);
    expect(routing.ownershipState).toBe('confirmed');
    expect(routing.requiresCustodyConfirmation).toBe(false);
    expect(routing.primaryDepartment?.id).toBe('dept-gp-vwsc');
  });
});

describe('safe location precision, privacy redaction, and provenance validation', () => {
  it('rounds high-precision coordinates or omits them completely', () => {
    const coarse = sanitizeLocation({ lat: 25.781234, lng: 81.114567 }, 'block-village');
    expect(coarse.coordinates).toEqual({ lat: 25.78, lng: 81.11 });
    expect(coarse.masked).toBe(true);

    const omitted = sanitizeLocation({ lat: 25.781234, lng: 81.114567 }, 'omit');
    expect(omitted.coordinates).toBeNull();
    expect(omitted.masked).toBe(true);
  });

  it('detects and redacts Aadhaar-like IDs, phones, emails, and raw exact GPS pairs', () => {
    const sample = 'Call +91 9876543210, ID 1234 5678 9012, email a@b.org near 25.78123, 81.11456';
    const flags = detectSensitiveText(sample).map((item) => item.type);
    expect(flags).toEqual(expect.arrayContaining(['aadhaar-like', 'phone', 'email', 'exact-coordinates']));

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('a@b.org');
    expect(redacted).not.toContain('25.78123, 81.11456');
  });

  it('rejects duplicate provenance IDs, non-HTTPS URLs, and flags stale historical records', () => {
    expect(validateSourceUrl('http://jjm.up.gov.in/site/home').valid).toBe(false);
    expect(validateSourceUrl('https://evil.example/fake').valid).toBe(false);
    expect(validateSourceUrl('https://jjm.up.gov.in/site/home').valid).toBe(true);

    const dup = { ...INITIAL_ASSETS[0], id: 'asset-dup-id' };
    const indexed = indexProvenanceAssets([INITIAL_ASSETS[0], dup], '2026-12-30');
    expect(indexed.valid).toHaveLength(1);
    expect(indexed.rejected).toHaveLength(1);
    expect(indexed.rejected[0].reasons).toContain('Duplicate provenance recordId');

    const staleAsset = INITIAL_ASSETS.find((item) => item.id === 'asset-ka-kol-sm01');
    const freshness = getProvenanceFreshness(staleAsset.provenance, '2026-12-30');
    expect(freshness.isStale).toBe(true);
    expect(freshness.isLive).toBe(false);
    expect(freshness.status).toBe('stale-historical');
  });
});

describe('offline-first storage and deduplication keys', () => {
  it('persists, recovers from corrupt JSON, and falls back to memory on quota failure', () => {
    const store = createMemoryStorage();
    const saveOk = saveWorkspaceState({ customAssets: [], reports: [{ dedupKey: 'rwr-1' }], checklistDone: ['a'] }, store);
    expect(saveOk.saved).toBe(true);
    expect(loadWorkspaceState(store).state.reports).toHaveLength(1);

    const corruptStore = createMemoryStorage({ [STORAGE_KEY]: '{not-valid-json' });
    const recovered = loadWorkspaceState(corruptStore);
    expect(recovered.state.reports).toEqual([]);
    expect(recovered.warning).toMatch(/Corrupted/i);

    const throwingStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const failed = saveWorkspaceState({ customAssets: [], reports: [], checklistDone: [] }, throwingStore);
    expect(failed.saved).toBe(false);
    expect(failed.persistenceMode).toBe('memory');

    clearWorkspaceState(store);
    expect(loadWorkspaceState(store).state.reports).toEqual([]);
  });

  it('produces deterministic deduplication keys and updates matching queued reports', () => {
    const keyA = buildDedupKey({
      assetCode: 'REF-UP-FAT-HP-01',
      category: 'unsafe',
      state: 'Uttar Pradesh',
      district: 'Fatehpur',
      landmark: 'Outside School Gate',
      observedDate: '2026-12-30',
    });
    const keyB = buildDedupKey({
      assetCode: 'ref up fat hp 01',
      category: 'unsafe',
      state: 'uttar pradesh',
      district: 'fatehpur',
      landmark: 'outside school gate',
      observedDate: '2026-12-30',
    });
    expect(keyA).toBe(keyB);

    const first = upsertReportByDedupKey([], { dedupKey: keyA, localStatus: 'Draft' });
    const second = upsertReportByDedupKey(first.reports, { dedupKey: keyA, localStatus: 'Queued offline' });
    expect(first.deduplicated).toBe(false);
    expect(second.deduplicated).toBe(true);
    expect(second.reports).toHaveLength(1);
    expect(second.reports[0].localStatus).toBe('Queued offline');
  });
});
