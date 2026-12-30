import { describe, expect, it } from 'vitest';
import {
  buildHubSummaryMetrics,
  buildOfflinePlainTextExport,
  buildRevisionChain,
  detectNoticeConflicts,
  detectOverlappingJurisdictions,
  evaluateNoticeLifecycle,
  evaluatePortalFreshness,
  filterNoticesForDistrict,
  filterPubliclyApprovedNotices,
  resolveDistrictContext,
} from './noticeEngine.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  buildRedactedCorrectionDraft,
  isAllowedPublicHelpline,
  redactSensitiveInfrastructure,
  safePublicHelplineHref,
  sanitizePublicText,
  validateOfficialSourceUrl,
} from './privacy.js';
import {
  APPROVAL_STATUS,
  STORAGE_KEY,
  diffIsoDays,
  isValidIsoDate,
  validateCorrectionDraftInput,
  validateDistrictSelection,
  validateNoticeRecord,
} from './schema.js';
import {
  ILLUSTRATIVE_SCENARIO_NOTICES,
  OFFICIAL_NATIONAL_SOURCES,
  STATE_PROFILES,
} from './sources.js';
import {
  clearOfflineSnapshot,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
} from './storage.js';
import { COPY, HUB_LANGUAGES } from './translations.js';

function createMemoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    _map: map,
  };
}

describe('schema validation helpers (#8096)', () => {
  it('validates real calendar ISO dates and rejects invalid dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(diffIsoDays('2026-12-30', '2026-12-22')).toBe(8);
    expect(diffIsoDays('2026-12-30', 'bad-date')).toBeNull();
  });

  it('rejects malformed notice records missing required fields or enums', () => {
    const res = validateNoticeRecord({ id: 'X', noticeType: 'invalid', status: 'nope' });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(3);
  });

  it('clamps unknown states and districts safely to ALL', () => {
    expect(validateDistrictSelection({ stateCode: 'ZZ', district: 'Foo' }, STATE_PROFILES)).toEqual({
      stateCode: 'ALL',
      district: 'ALL',
    });
    expect(validateDistrictSelection({ stateCode: 'MH', district: 'Unknown' }, STATE_PROFILES)).toEqual({
      stateCode: 'MH',
      district: 'ALL',
    });
    expect(validateDistrictSelection({ stateCode: 'MH', district: 'Satara' }, STATE_PROFILES)).toEqual({
      stateCode: 'MH',
      district: 'Satara',
    });
  });

  it('validates correction draft fields', () => {
    expect(validateCorrectionDraftInput({ sourceId: '', reason: 'bad', summary: 'hi', observedDate: 'nope' }).valid).toBe(false);
    expect(
      validateCorrectionDraftInput({
        sourceId: 'ndma-sachet',
        reason: 'stale_notice',
        summary: 'Portal notice revision is outdated since yesterday.',
        observedDate: '2026-12-29',
      }).valid,
    ).toBe(true);
  });
});

describe('privacy, URL allowlist, and infrastructure redaction (#8096)', () => {
  it('ensures every non-null official source URL in catalog passes allowlist validation', () => {
    const allPortalUrls = [
      ...OFFICIAL_NATIONAL_SOURCES.map((s) => s.sourceUrl),
      ...STATE_PROFILES.flatMap((s) => s.sources.map((src) => src.sourceUrl)),
    ].filter(Boolean);

    expect(allPortalUrls.length).toBeGreaterThan(10);
    for (const url of allPortalUrls) {
      const checked = validateOfficialSourceUrl(url);
      expect(checked.valid).toBe(true);
      expect(ALLOWED_OFFICIAL_HOSTS).toContain(checked.hostname);
    }
  });

  it('rejects HTTP, javascript:, credentials, non-allowlisted hosts, and strips query strings', () => {
    expect(validateOfficialSourceUrl('http://sachet.ndma.gov.in/').reason).toBe('non_https');
    expect(validateOfficialSourceUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://user:pass@cwc.gov.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://unverified-example.com/alert').reason).toBe('host_not_allowlisted');
    expect(validateOfficialSourceUrl('https://cwc.gov.in/bulletins?token=secret#frag').url).toBe(
      'https://cwc.gov.in/bulletins',
    );
  });

  it('permits only short national helplines or 1800 toll-free numbers', () => {
    expect(isAllowedPublicHelpline('112')).toBe(true);
    expect(isAllowedPublicHelpline('1070')).toBe(true);
    expect(isAllowedPublicHelpline('1077')).toBe(true);
    expect(isAllowedPublicHelpline('1800112233')).toBe(true);
    expect(isAllowedPublicHelpline('9876543210')).toBe(false);
    expect(safePublicHelplineHref('9876543210')).toBe('');
    expect(safePublicHelplineHref('1077')).toBe('tel:1077');
  });

  it('redacts SCADA credentials, seepage coordinates, breach thresholds, internal codes, and PII', () => {
    const raw =
      'SCADA password=topsecret seepage at chainage 42 breach threshold 12m DSO-VUL-09 phone 9876543210 email officer@example.org aadhaar 1234 5678 9012';
    const result = sanitizePublicText(raw);
    expect(result.piiRedacted).toBe(true);
    expect(result.securityRedacted).toBe(true);
    expect(result.text).not.toContain('topsecret');
    expect(result.text).not.toContain('chainage 42');
    expect(result.text).not.toContain('12m');
    expect(result.text).not.toContain('DSO-VUL-09');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('officer@example.org');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(redactSensitiveInfrastructure('control room key location behind gate B').wasRedacted).toBe(true);
  });

  it('produces local-only redacted correction drafts with rejected unofficial URLs', () => {
    const draft = buildRedactedCorrectionDraft({
      sourceId: 'ndma-sachet',
      reason: 'wrong_url',
      observedDate: '2026-12-30',
      proposedUrl: 'https://evil.example.org/phish',
      summary: 'Old link; call 9876543210 and SCADA login=abc',
      generatedAt: '2026-12-30',
    });
    expect(draft.isPublicView).toBe(false);
    expect(draft.proposedOfficialUrl).toBeNull();
    expect(draft.urlRejectedReason).toBe('host_not_allowlisted');
    expect(draft.wasRedacted).toBe(true);
    expect(draft.redactedSummary).not.toContain('9876543210');
    expect(draft.redactedSummary).not.toContain('abc');
  });
});

describe('noticeEngine core workflows & edge cases (#8096)', () => {
  const { notices, excludedCount, redactedCount } = filterPubliclyApprovedNotices(
    ILLUSTRATIVE_SCENARIO_NOTICES,
  );

  it('excludes unapproved internal drafts and redacts sensitive fields', () => {
    expect(excludedCount).toBe(1);
    expect(notices.some((n) => n.id === 'DEMO-UNAPPROVED-INTERNAL-999')).toBe(false);
    expect(redactedCount).toBeGreaterThanOrEqual(1);
    const r2 = notices.find((n) => n.id === 'DEMO-REL-MH-001-R2');
    expect(r2.plainSummary.en).not.toContain('demo123');
    expect(r2.plainSummary.en).not.toContain('9876543210');
  });

  it('downgrades unallowlisted or missing source URLs to unavailable', () => {
    const res = filterPubliclyApprovedNotices([
      {
        id: 'TEST-BAD-URL',
        damId: 'DAM-T-1',
        damName: 'Test Dam',
        authority: 'Test Authority',
        riverBasin: 'Test Basin',
        stateCode: 'MH',
        district: 'Satara',
        noticeType: 'dam_release_notice',
        alertLevel: 'advisory',
        status: 'active',
        evacuationRequired: false,
        publishedAt: '2026-12-30',
        lastVerifiedDate: '2026-12-30',
        sourceUrl: 'http://insecure.example.com/notice',
        sourceStatus: 'available',
        approvalStatus: APPROVAL_STATUS,
        publicReleaseApproved: true,
        plainSummary: { en: 'Test summary' },
      },
    ]);
    expect(res.notices[0].sourceStatus).toBe('unavailable');
    expect(res.notices[0].sourceUrl).toBeNull();
  });

  it('detects stale releases, expired notices, withdrawn notices, and unavailable sources', () => {
    const staleNotice = notices.find((n) => n.id === 'DEMO-STALE-UP-003');
    const staleLc = evaluateNoticeLifecycle(staleNotice, '2026-12-30');
    expect(staleLc.isStale).toBe(true);
    expect(staleLc.freshnessState).toBe('stale');

    const expiredNotice = notices.find((n) => n.id === 'DEMO-EXP-OD-004');
    const expLc = evaluateNoticeLifecycle(expiredNotice, '2026-12-30');
    expect(expLc.isExpired).toBe(true);
    expect(expLc.lifecycleState).toBe('expired');
    expect(expLc.isCurrentCandidate).toBe(false);

    const withdrawnNotice = notices.find((n) => n.id === 'DEMO-WDR-PB-005');
    const wdrLc = evaluateNoticeLifecycle(withdrawnNotice, '2026-12-30');
    expect(wdrLc.isWithdrawn).toBe(true);
    expect(wdrLc.uncertaintyNote).toContain('withdrawal');

    const unavailNotice = notices.find((n) => n.id === 'DEMO-UNAVAIL-MP-006');
    const unavailLc = evaluateNoticeLifecycle(unavailNotice, '2026-12-30');
    expect(unavailLc.isUnavailableSource).toBe(true);
  });

  it('detects contradictory active notices sharing an overlapping downstream district without picking a winner', () => {
    const conflicts = detectNoticeConflicts(notices, '2026-12-30');
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    const belagaviConflict = conflicts.find(
      (c) => c.noticeIds.includes('DEMO-REL-MH-001-R2') && c.noticeIds.includes('DEMO-ADV-KA-002'),
    );
    expect(belagaviConflict).toBeDefined();
    expect(belagaviConflict.scope).toBe('overlapping_district');
    expect(belagaviConflict.sharedDistricts).toContain('belagavi');
    expect(belagaviConflict.summary).toContain('evacuation guidance disagrees');
  });

  it('detects inter-state basin overlaps and duplicate dam display names with distinct damIds', () => {
    const overlaps = detectOverlappingJurisdictions(notices);
    expect(overlaps.hasOverlap).toBe(true);
    expect(overlaps.multiStateBasins.some((b) => b.riverBasin === 'krishna basin' && b.states.includes('MH') && b.states.includes('KA'))).toBe(true);
    expect(overlaps.duplicateDamNames.some((d) => d.damIds.includes('DAM-MH-KRI-01') && d.damIds.includes('DAM-KA-KRI-02'))).toBe(true);
  });

  it('traces full supersession revision chains forward and backward', () => {
    const r2 = notices.find((n) => n.id === 'DEMO-REL-MH-001-R2');
    const chain = buildRevisionChain(r2, notices);
    expect(chain.map((c) => c.id)).toEqual(['DEMO-REL-MH-001-R1', 'DEMO-REL-MH-001-R2']);
  });

  it('filters downstream notices across state boundaries and supports staleOnly / includeHistory', () => {
    const kaNotices = filterNoticesForDistrict(notices, { stateCode: 'KA', district: 'ALL' }, { referenceDate: '2026-12-30' });
    expect(kaNotices.some((n) => n.id === 'DEMO-REL-MH-001-R2')).toBe(true);
    expect(kaNotices.some((n) => n.id === 'DEMO-ADV-KA-002')).toBe(true);

    const staleOnly = filterNoticesForDistrict(notices, { staleOnly: true }, { referenceDate: '2026-12-30' });
    expect(staleOnly.map((n) => n.id)).toEqual(['DEMO-STALE-UP-003']);

    const activeOnly = filterNoticesForDistrict(notices, { includeHistory: false }, { referenceDate: '2026-12-30' });
    expect(activeOnly.some((n) => n.id === 'DEMO-EXP-OD-004')).toBe(false);
    expect(activeOnly.some((n) => n.id === 'DEMO-WDR-PB-005')).toBe(false);
    expect(activeOnly.some((n) => n.id === 'DEMO-REL-MH-001-R1')).toBe(false);
  });

  it('resolves MP unavailable source honestly and computes portal freshness', () => {
    const mpCtx = resolveDistrictContext('MP', 'Narmadapuram', '2026-12-30');
    expect(mpCtx.hasUnavailableSources).toBe(true);
    expect(mpCtx.stateSources[0].sourceUrl).toBeNull();
    expect(evaluatePortalFreshness('2026-08-01', '2026-12-30').state).toBe('stale');
    expect(evaluatePortalFreshness('2026-12-20', '2026-12-30').state).toBe('fresh');
  });

  it('builds summary metrics and plain-text offline export with disclaimers', () => {
    const conflicts = detectNoticeConflicts(notices, '2026-12-30');
    const metrics = buildHubSummaryMetrics(notices, notices, {
      referenceDate: '2026-12-30',
      conflicts,
      excludedCount,
      redactedCount,
    });
    expect(metrics.stale).toBe(1);
    expect(metrics.expired).toBe(1);
    expect(metrics.unavailable).toBe(1);
    expect(metrics.excludedCount).toBe(1);

    const ctx = resolveDistrictContext('MH', 'Satara', '2026-12-30');
    const text = buildOfflinePlainTextExport({
      context: ctx,
      notices: notices.slice(0, 1),
      referenceDate: '2026-12-30',
      datasetMode: 'illustrative',
      exportedAt: '2026-12-30T12:00:00Z',
    });
    expect(text).toContain('NOT A FORECASTING OR WARNING AUTHORITY');
    expect(text).toContain('ILLUSTRATIVE DEMO SCENARIOS');
    expect(text).toContain('112');
    expect(text).not.toContain('<script');
  });
});

describe('offline storage recovery (#8096)', () => {
  it('saves, loads, sanitizes, and clears offline snapshots safely', () => {
    const storage = createMemoryStorage();
    const { notices } = filterPubliclyApprovedNotices(ILLUSTRATIVE_SCENARIO_NOTICES);
    const saved = saveOfflineSnapshot(
      {
        selectedState: 'MH',
        selectedDistrict: 'Satara',
        lowBandwidth: true,
        datasetMode: 'illustrative',
        notices,
        savedAt: '2026-12-30T12:00:00Z',
      },
      storage,
    );
    expect(saved.saved).toBe(true);

    const loaded = loadOfflineSnapshot(storage);
    expect(loaded.state.selectedState).toBe('MH');
    expect(loaded.state.selectedDistrict).toBe('Satara');
    expect(loaded.state.lowBandwidth).toBe(true);
    expect(loaded.state.cachedNotices.length).toBe(notices.length);

    const cleared = clearOfflineSnapshot(storage);
    expect(cleared.cleared).toBe(true);
    expect(loadOfflineSnapshot(storage).state.savedAt).toBeNull();
  });

  it('recovers gracefully from corrupted JSON, schema mismatch, missing storage, and QuotaExceededError', () => {
    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    expect(loadOfflineSnapshot(corrupt).notice).toContain('corrupted JSON');

    const oldSchema = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, savedAt: '2025-01-01' }),
    });
    expect(loadOfflineSnapshot(oldSchema).notice).toContain('older format');

    expect(loadOfflineSnapshot(null).storageAvailable).toBe(false);

    const fullStorage = {
      getItem: () => null,
      setItem: () => {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      },
      removeItem: () => {},
    };
    const quotaResult = saveOfflineSnapshot({ notices: [] }, fullStorage);
    expect(quotaResult.saved).toBe(false);
    expect(quotaResult.notice).toContain('full');
  });
});

describe('multilingual dictionary parity (#8096)', () => {
  it('provides complete copy keys for all 4 repository languages', () => {
    const enKeys = Object.keys(COPY.en).sort();
    for (const lang of HUB_LANGUAGES) {
      expect(COPY[lang.code]).toBeDefined();
      expect(Object.keys(COPY[lang.code]).sort()).toEqual(enKeys);
      expect(Object.keys(COPY[lang.code].tabs).sort()).toEqual(Object.keys(COPY.en.tabs).sort());
      expect(Object.keys(COPY[lang.code].metricsLabels).sort()).toEqual(
        Object.keys(COPY.en.metricsLabels).sort(),
      );
    }
  });
});
