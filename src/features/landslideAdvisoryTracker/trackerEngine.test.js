import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CONTROL_ROOM_AND_RELIEF_RECORDS,
  INITIAL_NOTICES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  DEFAULT_AS_OF_DATE,
  DEFAULT_AS_OF_ISO,
  STORAGE_KEY,
  validateAuthorityNoticeDraft,
  validateNoticeRecord,
  validateOfficialSource,
  validateResidentFlagDraft,
} from './schema.js';
import {
  detectHazardPredictionClaim,
  detectUnverifiedRouteClaim,
  detectVictimOrCasualtyContent,
  escapeCsvCell,
  isSafeOfficialUrl,
  redactSensitiveText,
} from './privacy.js';
import {
  buildAccessibleAlertSummary,
  buildCsvExport,
  buildJsonExport,
  buildLowBandwidthTextSummary,
  createResidentFlag,
  detectConflictingNotices,
  evaluateDateFreshness,
  evaluateNoticeFreshness,
  filterNotices,
  publishTimeBoundedNotice,
} from './trackerEngine.js';
import { clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';

describe('catalog integrity, official URLs, and schema validation', () => {
  it('validates every official source against allowlisted HTTPS rules', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThan(10);
    OFFICIAL_SOURCES.forEach((src) => {
      const res = validateOfficialSource(src);
      expect(res.valid, `${src.id}: ${res.errors.join(', ')}`).toBe(true);
      if (src.sourceUrl !== null) {
        expect(isSafeOfficialUrl(src.sourceUrl)).toBe(true);
      }
    });
  });

  it('validates every seeded notice and ensures no live feed is fabricated', () => {
    INITIAL_NOTICES.forEach((notice) => {
      const res = validateNoticeRecord(notice);
      expect(res.valid, `${notice.id}: ${res.errors.join(', ')}`).toBe(true);
      expect(notice.liveFeedStatus).toBe('not_connected');
      expect(notice.dataKind).toBe('illustrative_demo');
    });
  });

  it('rejects unsafe, non-HTTPS, credentialed, or non-allowlisted official URLs', () => {
    expect(isSafeOfficialUrl('http://ndma.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialUrl('https://user:pass@ndma.gov.in/')).toBe(false);
    expect(isSafeOfficialUrl('https://example.com/fake-notice')).toBe(false);
    expect(isSafeOfficialUrl('https://sachet.ndma.gov.in/')).toBe(true);
  });

  it('flags unavailable relief shelter feed honestly without inventing addresses or numbers', () => {
    const shelterPlaceholder = CONTROL_ROOM_AND_RELIEF_RECORDS.find(
      (r) => r.id === 'shelter-live-unavailable',
    );
    expect(shelterPlaceholder).toBeDefined();
    expect(shelterPlaceholder.verificationStatus).toBe('unavailable');
    expect(shelterPlaceholder.phones).toHaveLength(0);
    expect(shelterPlaceholder.sourceUrl).toBeNull();
    expect(shelterPlaceholder.lastVerifiedDate).toBeNull();
  });
});

describe('stale closures, expired notices, and conflicting advisories', () => {
  it('classifies fresh, aging, stale, expired, superseded, and unavailable notices accurately', () => {
    const freshAdvisory = INITIAL_NOTICES.find((n) => n.id === 'adv-uk-chm-001');
    expect(evaluateNoticeFreshness(freshAdvisory, DEFAULT_AS_OF_ISO).state).toBe('fresh');

    const staleClosure = INITIAL_NOTICES.find((n) => n.id === 'cls-kl-wyn-stale');
    const staleEval = evaluateNoticeFreshness(staleClosure, DEFAULT_AS_OF_ISO);
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.isExpired).toBe(true);
    expect(staleEval.state).toBe('expired');

    const staleNoExpiry = { ...staleClosure, validUntil: '2027-01-05T00:00:00Z' };
    expect(evaluateNoticeFreshness(staleNoExpiry, DEFAULT_AS_OF_ISO).state).toBe('stale');

    const futureNotice = { ...freshAdvisory, lastVerifiedAt: '2027-02-01T00:00:00Z' };
    expect(evaluateNoticeFreshness(futureNotice, DEFAULT_AS_OF_ISO).state).toBe('stale');

    const unavailableNotice = INITIAL_NOTICES.find((n) => n.id === 'cls-as-dmh-unavailable');
    expect(evaluateNoticeFreshness(unavailableNotice, DEFAULT_AS_OF_ISO).state).toBe('unavailable');

    const supersededNotice = INITIAL_NOTICES.find((n) => n.id === 'cls-hp-mnd-superseded');
    expect(evaluateNoticeFreshness(supersededNotice, DEFAULT_AS_OF_ISO).state).toBe('superseded');
  });

  it('detects conflicting advisories on the same district and corridor automatically', () => {
    const conflicts = detectConflictingNotices(INITIAL_NOTICES);
    expect(conflicts.conflictGroups.length).toBeGreaterThanOrEqual(1);
    const manganGroup = conflicts.conflictGroups.find((g) => g.district === 'Mangan');
    expect(manganGroup).toBeDefined();
    expect(manganGroup.noticeCodes).toContain('DEMO-CLS-SK-MNG-010A');
    expect(manganGroup.noticeCodes).toContain('DEMO-CLS-SK-MNG-010B');
    expect(conflicts.conflictsByNoticeId['cls-sk-mng-conflict-a']).toBeDefined();
    expect(conflicts.conflictsByNoticeId['cls-sk-mng-conflict-b']).toBeDefined();

    // Filtering strictly by conflicting returns only the conflicting corridor pair.
    const onlyConflicts = filterNotices(
      INITIAL_NOTICES,
      { freshness: 'conflicting' },
      conflicts.conflictsByNoticeId,
      DEFAULT_AS_OF_ISO,
    );
    expect(onlyConflicts.map((n) => n.id)).toEqual(
      expect.arrayContaining(['cls-sk-mng-conflict-a', 'cls-sk-mng-conflict-b']),
    );
    expect(onlyConflicts.length).toBe(2);
  });

  it('ignores superseded notices when checking for active conflicts', () => {
    const pair = [
      {
        id: 'n1',
        noticeCode: 'C-1',
        state: 'Sikkim',
        district: 'Mangan',
        corridor: 'Bridge Km 2',
        status: 'closed',
        verificationStatus: 'verified',
      },
      {
        id: 'n2',
        noticeCode: 'C-2',
        state: 'Sikkim',
        district: 'Mangan',
        corridor: 'Bridge Km 2',
        status: 'superseded',
        verificationStatus: 'superseded',
      },
    ];
    expect(detectConflictingNotices(pair).conflictGroups).toHaveLength(0);
  });

  it('builds plain-language accessible alert summaries with accurate counts', () => {
    const conflicts = detectConflictingNotices(INITIAL_NOTICES);
    const summary = buildAccessibleAlertSummary(INITIAL_NOTICES, conflicts, {
      asOfIso: DEFAULT_AS_OF_ISO,
    });
    expect(summary.conflictCount).toBe(2);
    expect(summary.staleOrExpiredCount).toBe(2);
    expect(summary.unavailableCount).toBe(1);
    expect(summary.supersededCount).toBe(1);
    expect(summary.summaryText).toMatch(/Live government feeds are not connected/i);
    expect(summary.summaryText).toMatch(/1077 \/ 112/);
  });

  it('evaluates date-based staleness for control rooms and references', () => {
    expect(
      evaluateDateFreshness({ lastVerifiedDate: '2026-12-30' }, DEFAULT_AS_OF_DATE, 'control_room_days').state,
    ).toBe('fresh');
    expect(
      evaluateDateFreshness({ lastVerifiedDate: '2026-08-01' }, DEFAULT_AS_OF_DATE, 'control_room_days').isStale,
    ).toBe(true);
    expect(
      evaluateDateFreshness({ lastVerifiedDate: '2027-01-10' }, DEFAULT_AS_OF_DATE, 'reference_days').isStale,
    ).toBe(true);
  });
});

describe('safety guards: no predictions, no unverified routes, privacy minimization', () => {
  it('blocks hazard prediction wording and unverified route recommendations', () => {
    expect(detectHazardPredictionClaim('85% chance of landslide tomorrow').blocked).toBe(true);
    expect(detectHazardPredictionClaim('AI hazard prediction score is high').blocked).toBe(true);
    expect(detectHazardPredictionClaim('Heavy rain caution issued by DDMA').blocked).toBe(false);

    expect(detectUnverifiedRouteClaim('Take the shortcut forest track').blocked).toBe(true);
    expect(detectUnverifiedRouteClaim('Recommended bypass is upper estate lane').blocked).toBe(true);
    expect(detectUnverifiedRouteClaim('Follow only official police signage').blocked).toBe(false);
  });

  it('blocks victim identities and unverified casualty counts', () => {
    expect(detectVictimOrCasualtyContent('victim: Ramesh Kumar').blocked).toBe(true);
    expect(detectVictimOrCasualtyContent('12 people dead in slide').blocked).toBe(true);
    expect(detectVictimOrCasualtyContent('Closure notice timestamp is missing').blocked).toBe(false);
  });

  it('redacts sensitive identifiers, vehicle plates, UPI, OTP, and GPS coordinates', () => {
    const sample =
      'Call 9876543210, mail a@b.in, OTP: 482910, UPI rahul@okaxis, vehicle UK 07 AB 1234, coords 30.4012, 79.3219';
    const res = redactSensitiveText(sample);
    expect(res.hadSensitiveData).toBe(true);
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('a@b.in');
    expect(res.text).not.toContain('482910');
    expect(res.text).not.toContain('rahul@okaxis');
    expect(res.text).not.toContain('UK 07 AB 1234');
    expect(res.text).not.toContain('30.4012');
  });

  it('neutralizes CSV formula injection (CWE-1236)', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('Safe value')).toBe('"Safe value"');
  });
});

describe('time-bounded authority notice publishing & resident flagging', () => {
  it('enforces role confirmation, expiry > start, max 90 days, allowlisted HTTPS, and bans predictions', () => {
    const bad = validateAuthorityNoticeDraft({
      authorityRoleConfirmed: false,
      recordType: 'road_closure',
      status: 'closed',
      state: 'Uttarakhand',
      district: 'Chamoli',
      corridor: 'Km 10-12',
      issuingAuthority: 'DDMA Chamoli',
      title: 'Predicted landslide risk score',
      summary: '90% chance of landslide and take the shortcut village track.',
      effectiveFrom: '2026-12-31T10:00',
      validUntil: '2026-12-30T10:00',
      sourceUrl: 'https://example.org/unofficial',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('publishes a valid time-bounded notice, supersedes prior version, and flags conflicts', () => {
    const result = publishTimeBoundedNotice(
      INITIAL_NOTICES,
      {
        authorityRoleConfirmed: true,
        recordType: 'road_closure',
        status: 'reopened_official',
        state: 'Sikkim',
        district: 'Mangan',
        corridor: 'Sample River Crossing Approach Km 11-13',
        jurisdiction: 'district',
        issuingAuthority: 'DDMA Mangan',
        title: 'Official reopening test notice after inspection',
        summary: 'Sample reopening entry conflicting with active closed notice on same corridor.',
        effectiveFrom: '2026-12-30T19:00',
        validUntil: '2026-12-31T19:00',
        sourceUrl: 'https://mangan.nic.in/',
        supersedesNoticeId: 'cls-sk-mng-conflict-a',
      },
      { asOfIso: DEFAULT_AS_OF_ISO },
    );

    expect(result.ok).toBe(true);
    expect(result.publishedNotice.dataKind).toBe('authority_local_draft');
    expect(result.publishedNotice.liveFeedStatus).toBe('not_connected');
    expect(result.conflict).not.toBeNull();
    const superseded = result.notices.find((n) => n.id === 'cls-sk-mng-conflict-a');
    expect(superseded.status).toBe('superseded');
    expect(superseded.versions.length).toBeGreaterThan(1);
  });

  it('validates resident flags, redacts PII, detects duplicates, and never alters official status', () => {
    const blocked = validateResidentFlagDraft({
      flagCategory: 'missing_closure',
      state: 'Uttarakhand',
      district: 'Chamoli',
      corridorOrTopic: 'Km 14 stretch',
      description: 'victim: Anita Sharma trapped; 3 people dead near slope.',
    });
    expect(blocked.valid).toBe(false);

    const first = createResidentFlag(
      [],
      {
        flagCategory: 'contradictory_advisory',
        state: 'Sikkim',
        district: 'Mangan',
        corridorOrTopic: 'Sample River Crossing Approach Km 11-13',
        description: 'Two notices disagree on road status. Reach me at 9876543210 for clarification.',
        sourceReferenceUrl: 'https://mangan.nic.in/',
      },
      { asOfIso: DEFAULT_AS_OF_ISO },
    );
    expect(first.ok).toBe(true);
    expect(first.flag.modifiesOfficialStatus).toBe(false);
    expect(first.flag.hadSensitiveDataRedacted).toBe(true);
    expect(first.flag.description).not.toContain('9876543210');

    const dup = createResidentFlag(
      first.flags,
      {
        flagCategory: 'contradictory_advisory',
        state: 'Sikkim',
        district: 'Mangan',
        corridorOrTopic: 'Sample River Crossing Approach Km 11-13',
        description: 'Duplicate local flag for the same contradictory order.',
      },
      { asOfIso: DEFAULT_AS_OF_ISO },
    );
    expect(dup.ok).toBe(true);
    expect(dup.isPossibleDuplicate).toBe(true);
  });
});

describe('low-bandwidth exports & opt-in storage recovery', () => {
  beforeEach(() => {
    clearTrackerState();
  });

  it('builds plain-text, formula-safe CSV, and public JSON exports without personal flags', () => {
    const conflictInfo = detectConflictingNotices(INITIAL_NOTICES);
    const txt = buildLowBandwidthTextSummary({
      notices: INITIAL_NOTICES,
      controlRelief: CONTROL_ROOM_AND_RELIEF_RECORDS,
      conflictInfo,
      asOfIso: DEFAULT_AS_OF_ISO,
    });
    expect(txt).toContain('CIVIC HELP SETU');
    expect(txt).toContain('CONFLICT WARNING');
    expect(txt).toContain('1077');
    expect(txt).toContain('NOT CONNECTED');

    const csv = buildCsvExport(
      [
        {
          ...INITIAL_NOTICES[0],
          title: 'Safe title',
          corridor: '=SUM(A1:A2)',
        },
      ],
      conflictInfo.conflictsByNoticeId,
      DEFAULT_AS_OF_ISO,
    );
    expect(csv).toContain('"\'=SUM(A1:A2)"');

    const json = JSON.parse(
      buildJsonExport({
        notices: INITIAL_NOTICES,
        controlRelief: CONTROL_ROOM_AND_RELIEF_RECORDS,
        conflictInfo,
        asOfIso: DEFAULT_AS_OF_ISO,
      }),
    );
    expect(json.liveFeedStatus).toBe('not_connected');
    expect(json.conflictGroups.length).toBeGreaterThanOrEqual(1);
    expect(json.localFlags).toBeUndefined();
  });

  it('defaults to memory-only and recovers gracefully from corrupt or quota-exceeded storage', () => {
    const fakeStore = new Map();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k) => fakeStore.get(k) ?? null,
        setItem: (k, v) => fakeStore.set(k, v),
        removeItem: (k) => fakeStore.delete(k),
      },
    });

    // Without consent, nothing is written to localStorage.
    saveTrackerState({ consentToStoreLocally: false, lowBandwidthMode: true, localFlags: [] });
    expect(fakeStore.has(STORAGE_KEY)).toBe(false);

    // Corrupt JSON resets cleanly.
    fakeStore.set(STORAGE_KEY, '{not-json');
    const recovered = loadTrackerState();
    expect(recovered.storageNotice).toMatch(/Corrupt browser data/i);
    expect(recovered.state.localFlags).toEqual([]);

    // QuotaExceededError falls back to memory safely.
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => null,
        setItem: (k) => {
          if (k === STORAGE_KEY) throw new Error('QuotaExceededError');
        },
        removeItem: () => {},
      },
    });
    const quotaRes = saveTrackerState({
      consentToStoreLocally: true,
      lowBandwidthMode: true,
      localFlags: [],
    });
    expect(quotaRes.ok).toBe(false);
    expect(quotaRes.storageMode).toBe('memory');
    vi.unstubAllGlobals();
  });
});
