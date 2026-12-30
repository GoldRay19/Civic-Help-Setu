// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEMO_REPORTS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './sources.js';
import {
  containsExactCoordinates,
  detectSensitiveData,
  escapeCsvCell,
  isAllowlistedOfficialUrl,
  maskReferenceHint,
  redactTrackerText,
  stripDisallowedKeys,
  toPublicSourceRecord,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionDraft,
  validateJurisdictionProfile,
  validateReportDraft,
  validateSourceRecord,
  validateStatusUpdate,
} from './schema.js';
import {
  assessDuplicateMatch,
  buildPlainTextSummary,
  buildPrivatePacketJson,
  buildPublicSourcesCsv,
  evaluateSourceFreshness,
  evaluateWorkStatusFreshness,
  findCandidateDuplicates,
  groupDuplicateReports,
  resolveRouting,
} from './engine.js';
import {
  STORAGE_KEY,
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage.js';

const REF_DATE = '2026-12-30';

beforeEach(() => {
  localStorage.clear();
  clearPersistedState();
});

describe('catalog integrity and no-invented-deadline policy', () => {
  it('validates every jurisdiction profile with no unsourced repair deadlines', () => {
    for (const profile of JURISDICTION_PROFILES) {
      const res = validateJurisdictionProfile(profile);
      expect(res.errors, `Profile ${profile.id} failed`).toEqual([]);
      expect(res.valid).toBe(true);
      expect(profile.publishedRepairDeadline).toBeNull();
    }
  });

  it('rejects a jurisdiction profile claiming a repair deadline without official source URL and date', () => {
    const forged = {
      ...JURISDICTION_PROFILES[0],
      publishedRepairDeadline: '24 hours guaranteed',
      deadlineSourceUrl: null,
      deadlineVerifiedDate: null,
    };
    const res = validateJurisdictionProfile(forged);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('deadlineSourceUrl'))).toBe(true);
    expect(res.errors.some((e) => e.includes('deadlineVerifiedDate'))).toBe(true);
  });

  it('validates every official source record and rejects HTTP or unofficial URLs', () => {
    for (const source of OFFICIAL_SOURCES) {
      const res = validateSourceRecord(source);
      expect(res.errors, `Source ${source.id} failed`).toEqual([]);
      expect(res.valid).toBe(true);
    }

    expect(isAllowlistedOfficialUrl('http://ndma.gov.in/')).toBe(false);
    expect(isAllowlistedOfficialUrl('https://evil.example.com/gov.in')).toBe(false);
    expect(isAllowlistedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowlistedOfficialUrl('https://user:pass@ndma.gov.in/')).toBe(false);
    expect(isAllowlistedOfficialUrl('https://railmadad.indianrailways.gov.in/')).toBe(true);
  });
});

describe('routing and unclear ownership', () => {
  it('flags unclear ownership explicitly and provides verification steps instead of guessing', () => {
    const routing = resolveRouting(
      {
        jurisdictionId: 'dl_delhi',
        facilityCategoryId: 'transit_stop',
        faultTypeId: 'exposed_wiring_hazard',
        ownershipId: 'unknown_unclear',
      },
      REF_DATE
    );
    expect(routing.ownershipUnclear).toBe(true);
    expect(routing.ownershipVerificationSteps.length).toBeGreaterThanOrEqual(3);
    expect(routing.primaryAuthority).toContain('unconfirmed');
    expect(routing.lifeSafetyHazard).toBe(true);
    expect(routing.emergencyAction).toContain('112');
    expect(routing.deadlinePolicy.publishedRepairDeadline).toBeNull();
  });

  it('flags split road ownership risk for Delhi municipal selections', () => {
    const routing = resolveRouting(
      {
        jurisdictionId: 'dl_delhi',
        facilityCategoryId: 'evacuation_corridor',
        faultTypeId: 'multi_pole_dark_stretch',
        ownershipId: 'municipal_ulb',
      },
      REF_DATE
    );
    expect(routing.ownershipUnclear).toBe(true);
    expect(routing.jurisdiction.splitOwnershipRisk).toBe('high');
  });

  it('routes railway station approach issues to RailMadad and marks unmapped states honestly', () => {
    const rail = resolveRouting(
      {
        jurisdictionId: 'tn_chennai',
        facilityCategoryId: 'transit_stop',
        faultTypeId: 'single_lamp_out',
        ownershipId: 'transit_rail_authority',
      },
      REF_DATE
    );
    expect(rail.primaryPortalUrl).toBe('https://railmadad.indianrailways.gov.in/');
    expect(rail.ownershipUnclear).toBe(false);

    const unmapped = resolveRouting(
      {
        jurisdictionId: 'other_state_ut',
        facilityCategoryId: 'emergency_shelter',
        faultTypeId: 'shelter_backup_lighting_failed',
        ownershipId: 'shelter_ddma_nodal',
      },
      REF_DATE
    );
    expect(unmapped.hasUnavailableSource).toBe(true);
    expect(unmapped.sources.some((s) => s.id === 'src-ndma-shelters')).toBe(true);
  });
});

describe('duplicate grouping and repeated reports', () => {
  it('groups repeated reports matching the same normalized pole stencil inside the same jurisdiction', () => {
    const reports = [
      {
        id: 'r1',
        jurisdictionId: 'tn_chennai',
        facilityCategoryId: 'evacuation_corridor',
        faultTypeId: 'multi_pole_dark_stretch',
        ownershipId: 'municipal_ulb',
        coarseZone: 'WARD-12',
        landmark: 'East Canal footbridge approach',
        assetRef: 'w12 p04',
        observedDate: '2026-12-10',
        officialStatusId: 'assigned_pending',
        lastStatusUpdateDate: '2026-12-10',
      },
      {
        id: 'r2',
        jurisdictionId: 'tn_chennai',
        facilityCategoryId: 'evacuation_corridor',
        faultTypeId: 'multi_pole_dark_stretch',
        ownershipId: 'municipal_ulb',
        coarseZone: 'WARD-12',
        landmark: 'Canal bridge bus stop',
        assetRef: 'W12-P04',
        observedDate: '2026-12-22',
        officialStatusId: 'reopened_repeat_outage',
        lastStatusUpdateDate: '2026-12-23',
      },
      {
        id: 'r3',
        jurisdictionId: 'ka_bengaluru',
        facilityCategoryId: 'evacuation_corridor',
        faultTypeId: 'single_lamp_out',
        ownershipId: 'municipal_ulb',
        coarseZone: 'WARD-12',
        landmark: 'Different city same stencil code',
        assetRef: 'W12-P04',
        observedDate: '2026-12-22',
        officialStatusId: 'local_draft_only',
        lastStatusUpdateDate: '2026-12-22',
      },
    ];

    const groups = groupDuplicateReports(reports, REF_DATE);
    expect(groups).toHaveLength(2);
    const repeatGroup = groups.find((g) => g.isRepeated);
    expect(repeatGroup.count).toBe(2);
    expect(repeatGroup.matchReasons).toContain('same_asset_id');
    expect(repeatGroup.earliestObserved).toBe('2026-12-10');
    expect(repeatGroup.latestObserved).toBe('2026-12-22');
  });

  it('groups reports sharing coarse zone and landmark tokens even without a pole stencil ID', () => {
    const a = {
      id: 'a',
      jurisdictionId: 'mh_mumbai',
      facilityCategoryId: 'emergency_shelter',
      coarseZone: 'ward g north',
      landmark: 'Central Relief Shelter North Gate crossing',
      assetRef: '',
    };
    const b = {
      id: 'b',
      jurisdictionId: 'mh_mumbai',
      facilityCategoryId: 'emergency_shelter',
      coarseZone: 'WARD-G-NORTH',
      landmark: 'Relief Shelter North Gate bus bay',
      assetRef: '',
    };
    const match = assessDuplicateMatch(a, b);
    expect(match.isMatch).toBe(true);
    expect(['same_zone_and_landmark', 'same_facility_corridor']).toContain(match.reason);

    const candidates = findCandidateDuplicates(b, [a, ...DEMO_REPORTS]);
    expect(candidates[0].record.id).toBe('a');
  });
});

describe('stale work statuses and source freshness', () => {
  it('flags stale emergency, transit, and general work statuses without calling them published deadlines', () => {
    const staleEmergency = evaluateWorkStatusFreshness(
      {
        facilityCategoryId: 'evacuation_corridor',
        officialStatusId: 'assigned_pending',
        observedDate: '2026-12-01',
        lastStatusUpdateDate: '2026-12-10',
      },
      REF_DATE
    );
    expect(staleEmergency.state).toBe('stale');
    expect(staleEmergency.daysSinceUpdate).toBe(20);
    expect(staleEmergency.isPublishedDeadline).toBe(false);
    expect(staleEmergency.explanation).toContain('NOT a published government repair deadline');

    const recentGeneral = evaluateWorkStatusFreshness(
      {
        facilityCategoryId: 'general_public_access',
        officialStatusId: 'work_in_progress',
        observedDate: '2026-12-27',
        lastStatusUpdateDate: '2026-12-28',
      },
      REF_DATE
    );
    expect(recentGeneral.state).toBe('current');

    const unavailable = evaluateWorkStatusFreshness(
      {
        facilityCategoryId: 'emergency_shelter',
        officialStatusId: 'source_unavailable',
        observedDate: '2026-12-01',
        lastStatusUpdateDate: '2026-12-01',
      },
      REF_DATE
    );
    expect(unavailable.state).toBe('unavailable');

    const futureDate = evaluateWorkStatusFreshness(
      {
        facilityCategoryId: 'evacuation_corridor',
        officialStatusId: 'acknowledged_official',
        observedDate: '2026-12-20',
        lastStatusUpdateDate: '2027-01-05',
      },
      REF_DATE
    );
    expect(futureDate.state).toBe('unverified_date');
    expect(futureDate.label).toBe('FUTURE DATE');
  });

  it('auto-downgrades sources older than 180 days to stale and keeps unavailable sources honest', () => {
    const staleDemo = OFFICIAL_SOURCES.find((s) => s.id === 'src-stale-circular-demo');
    const unavailableDemo = OFFICIAL_SOURCES.find((s) => s.id === 'src-unavailable-live-feed');
    const conflictDemo = OFFICIAL_SOURCES.find((s) => s.id === 'src-dl-mcd');

    expect(evaluateSourceFreshness(staleDemo, REF_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness(unavailableDemo, REF_DATE).status).toBe('unavailable');
    expect(evaluateSourceFreshness(conflictDemo, REF_DATE).status).toBe('conflicting');
  });
});

describe('validation, privacy minimization, and CSV safety', () => {
  it('blocks exact GPS coordinates, PII, invalid dates, and future dates in report drafts', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(containsExactCoordinates('28.6139, 77.2090')).toBe(true);
    expect(containsExactCoordinates('13.08, 80.27')).toBe(true);

    const bad = validateReportDraft(
      {
        jurisdictionId: 'tn_chennai',
        facilityCategoryId: 'evacuation_corridor',
        faultTypeId: 'multi_pole_dark_stretch',
        ownershipId: 'municipal_ulb',
        coarseZone: 'W1',
        landmark: 'Near 28.6139, 77.2090 junction',
        assetRef: 'BAD POLE$$$',
        observedDate: '2027-01-10',
        lastStatusUpdateDate: '2026-12-01',
        statusNote: 'Call 9876543210 or email citizen@example.org aadhaar 1234 5678 9012',
      },
      REF_DATE
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.coarseZone).toBeTruthy();
    expect(bad.errors.landmark).toContain('exact GPS coordinates');
    expect(bad.errors.assetRef).toBeTruthy();
    expect(bad.errors.observedDate).toBeTruthy();
    expect(bad.errors.statusNote).not.toContain('9876543210');
    expect(bad.errors.statusNote).not.toContain('citizen@example.org');
  });

  it('redacts sensitive fields, masks receipt hints, strips upload keys, and neutralizes CSV formulas', () => {
    const raw = 'OTP is 445512, name: Ravi Kumar, upi ravi@okaxis, 12.9716, 77.5946';
    const sens = detectSensitiveData(raw);
    expect(sens.hasSensitive).toBe(true);
    expect(sens.categories).toEqual(
      expect.arrayContaining(['otp_or_pin', 'personal_or_home_detail', 'upi', 'exact_coordinates'])
    );
    const cleaned = redactTrackerText(raw);
    expect(cleaned).not.toContain('445512');
    expect(cleaned).not.toContain('Ravi Kumar');
    expect(cleaned).not.toContain('ravi@okaxis');

    expect(maskReferenceHint('GRV-2026-994821')).toBe('****4821');
    expect(maskReferenceHint('12')).toBe('**');

    const { cleaned: payload, strippedKeys } = stripDisallowedKeys({
      coarseZone: 'WARD-4',
      photo: 'base64...',
      latitude: 12.97,
      exif: {},
    });
    expect(payload).toEqual({ coarseZone: 'WARD-4' });
    expect(strippedKeys).toEqual(['photo', 'latitude', 'exif']);

    expect(escapeCsvCell('=CMD|calc!A0')).toBe('"\'=CMD|calc!A0"');
    expect(escapeCsvCell('  +1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');

    const csv = buildPublicSourcesCsv(OFFICIAL_SOURCES, REF_DATE);
    expect(csv.split('\n').length).toBeGreaterThan(10);
    expect(toPublicSourceRecord({ isPublicView: false, title: 'Private' })).toBeNull();
    expect(
      toPublicSourceRecord({
        isPublicView: true,
        sourceUrl: 'https://evil.example.org/',
        title: 'Bad',
      })
    ).toBeNull();
  });

  it('validates status updates and correction drafts cleanly', () => {
    const badStatus = validateStatusUpdate(
      {
        officialStatusId: 'assigned_pending',
        updateDate: '2026-12-01',
        officialUpdateUrl: 'https://unofficial.example.org/',
      },
      '2026-12-10',
      REF_DATE
    );
    expect(badStatus.valid).toBe(false);
    expect(badStatus.errors.length).toBe(2);

    const goodCorr = validateCorrectionDraft(
      {
        sourceId: 'src-tn-gcc-dir',
        issueType: 'broken_or_moved_url',
        observedDate: REF_DATE,
        proposedOfficialUrl: 'https://www.chennaicorporation.gov.in/gcc/complaints/',
        summary: 'Portal directory heading moved to electrical grievances section.',
      },
      REF_DATE
    );
    expect(goodCorr.valid).toBe(true);
    expect(goodCorr.sanitized.isPublicView).toBe(false);

    const routing = resolveRouting(DEMO_REPORTS[0], REF_DATE);
    const json = JSON.parse(buildPrivatePacketJson(DEMO_REPORTS[0], routing, REF_DATE));
    expect(json.isPublicView).toBe(false);
    expect(buildPlainTextSummary(DEMO_REPORTS[0], routing, REF_DATE)).toContain('STALE STATUS');
  });
});

describe('consent-gated storage and recovery', () => {
  it('writes nothing without explicit opt-in and clears on revocation or corrupted JSON', () => {
    const denied = savePersistedState({
      consentToStoreLocally: false,
      userReports: [{ id: 'u1', coarseZone: 'WARD-1' }],
    });
    expect(denied.saved).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    const allowed = savePersistedState({
      consentToStoreLocally: true,
      userReports: [
        {
          id: 'u1',
          jurisdictionId: 'tn_chennai',
          coarseZone: 'WARD-1',
          landmark: 'Bus stop near crossing',
          photo: 'should-be-stripped',
          officialUpdateUrl: 'javascript:alert(1)',
        },
      ],
    });
    expect(allowed.saved).toBe(true);
    const reloaded = loadPersistedState();
    expect(reloaded.state.userReports).toHaveLength(1);
    expect(reloaded.state.userReports[0].photo).toBeUndefined();
    expect(reloaded.state.userReports[0].officialUpdateUrl).toBe('');

    localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const recovered = loadPersistedState();
    expect(recovered.state.consentToStoreLocally).toBe(false);
    expect(recovered.notice).toContain('corrupted');

    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const quotaFallback = savePersistedState({
      consentToStoreLocally: true,
      userReports: [{ id: 'u2', coarseZone: 'WARD-2' }],
    });
    expect(quotaFallback.storageMode).toBe('memory');
    spy.mockRestore();
  });
});
