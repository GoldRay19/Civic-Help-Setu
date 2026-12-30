import { describe, it, expect } from 'vitest';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATES,
  LOCATION_COMPLETENESS,
  STORAGE_KEY,
  URGENCY_LEVELS,
  migrateReportToCurrentVersion,
  validateSourceRecord,
} from './schema.js';
import {
  checkAttachmentNameSafety,
  escapeCsvCell,
  redactSensitiveText,
  roundCoordinatesForPrivacy,
  safeOfficialHttpsUrl,
  stripForbiddenKeys,
  validateMaskedReference,
} from './privacy.js';
import {
  OFFICIAL_SOURCES,
  SAFE_EVIDENCE_CHECKLIST,
  STATE_PROFILES,
  SYNTHETIC_SAMPLE_REPORTS,
} from './sources.js';
import {
  appendStatusEvent,
  buildSafeCsvExport,
  buildSafeDispatchDraft,
  buildSafeJsonExport,
  createLocalReportRecord,
  detectDuplicateReports,
  evaluateLocationCompleteness,
  evaluateSourceFreshness,
  evaluateUrgency,
  resolveRoutingPlan,
  summarizeSourceFreshness,
} from './routingEngine.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

describe('official sources & freshness validation', () => {
  it('validates every catalog source record and enforces HTTPS allowlist on active URLs', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.valid, `${source.id}: ${check.errors.join(', ')}`).toBe(true);
      if (source.sourceUrl) {
        expect(safeOfficialHttpsUrl(source.sourceUrl), `unsafe URL in ${source.id}`).not.toBeNull();
      }
    }
  });

  it('classifies verified, incomplete, conflicting, stale/expired, missing, and unavailable sources', () => {
    const map = Object.fromEntries(
      OFFICIAL_SOURCES.map((src) => [
        src.id,
        evaluateSourceFreshness(src, DEFAULT_REFERENCE_DATE).state,
      ]),
    );
    expect(map['src-erss-112']).toBe(FRESHNESS_STATES.VERIFIED);
    expect(map['src-imd-live-nowcast']).toBe(FRESHNESS_STATES.STALE);
    expect(map['src-nhai-culvert']).toBe(FRESHNESS_STATES.CONFLICTING);
    expect(map['src-railmadad-culvert']).toBe(FRESHNESS_STATES.EXPIRED);
    expect(map['src-live-ticket-api']).toBe(FRESHNESS_STATES.UNAVAILABLE);
    expect(map['src-district-ulb-missing']).toBe(FRESHNESS_STATES.MISSING);

    const imd = OFFICIAL_SOURCES.find((src) => src.id === 'src-imd-live-nowcast');
    expect(
      evaluateSourceFreshness({ ...imd, lastVerifiedDate: '2026-12-28' }, DEFAULT_REFERENCE_DATE).state,
    ).toBe(FRESHNESS_STATES.INCOMPLETE);

    const summary = summarizeSourceFreshness(OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    expect(summary.needsStaleBanner).toBe(true);
    expect(summary.hasUnavailableSources).toBe(true);
  });

  it('validates all state profile URLs that are non-null', () => {
    for (const profile of STATE_PROFILES) {
      for (const field of ['waterBoardUrl', 'grievancePortalUrl', 'pollutionBoardUrl']) {
        if (profile[field]) {
          expect(safeOfficialHttpsUrl(profile[field]), `${profile.code}.${field}`).not.toBeNull();
        }
      }
    }
  });

  it('blocks insecure URLs, credentials, localhost, IPs, shorteners, and unknown domains', () => {
    expect(safeOfficialHttpsUrl('http://112.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@112.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://localhost/admin')).toBeNull();
    expect(safeOfficialHttpsUrl('https://127.0.0.1/status')).toBeNull();
    expect(safeOfficialHttpsUrl('https://bit.ly/fake-gov')).toBeNull();
    expect(safeOfficialHttpsUrl('https://example.org/drain')).toBeNull();
    expect(safeOfficialHttpsUrl('https://cms.bwssb.gov.in/')).toBe('https://cms.bwssb.gov.in/');
  });
});

describe('urgency triage and cross-agency routing', () => {
  it('distinguishes routine maintenance from rain-surge, urgent hazard, and immediate emergency', () => {
    expect(
      evaluateUrgency({ categoryId: 'storm_drain_blockage', hazardFlags: [], weatherContext: 'dry' }).level,
    ).toBe(URGENCY_LEVELS.ROUTINE_MAINTENANCE);

    expect(
      evaluateUrgency({
        categoryId: 'storm_drain_blockage',
        hazardFlags: [],
        weatherContext: 'heavy_rain_active',
      }).level,
    ).toBe(URGENCY_LEVELS.PRIORITY_RAIN_RISK);

    expect(
      evaluateUrgency({ categoryId: 'sewage_overflow', hazardFlags: [], weatherContext: 'dry' }).level,
    ).toBe(URGENCY_LEVELS.URGENT_HAZARD);

    const emergency = evaluateUrgency({
      categoryId: 'storm_drain_blockage',
      hazardFlags: ['live_or_fallen_wire'],
      weatherContext: 'heavy_rain_active',
    });
    expect(emergency.level).toBe(URGENCY_LEVELS.EMERGENCY_IMMEDIATE);
    expect(emergency.isEmergency).toBe(true);
  });

  it('routes sewage overflow, highway culverts, industrial discharge, and sensitive sites across agencies', () => {
    const sewagePlan = resolveRoutingPlan({
      categoryId: 'sewage_overflow',
      hazardFlags: ['drinking_water_or_sensitive_site'],
      weatherContext: 'heavy_rain_active',
      stateCode: 'KA',
      serviceAreaId: 'municipal_corporation',
      district: 'Bengaluru',
      wardOrZone: 'Ward 42',
      landmark: 'Outside Market Bus Stand',
    });
    expect(sewagePlan.primaryAuthority.id).toBe('water_sewerage_board');
    expect(sewagePlan.parallelAuthorities.map((a) => a.id)).toEqual(
      expect.arrayContaining(['drinking_water_quality', 'disaster_management_ddma', 'municipal_swd_works']),
    );
    expect(sewagePlan.safeStateLinks.waterBoardUrl).toBe('https://cms.bwssb.gov.in/');

    const culvertPlan = resolveRoutingPlan({
      categoryId: 'damaged_drain_or_cover',
      hazardFlags: ['open_or_missing_manhole'],
      weatherContext: 'dry',
      stateCode: 'MH',
      serviceAreaId: 'highway_or_rail_corridor',
      district: 'Pune',
      wardOrZone: 'Zone 4',
      landmark: 'NH-48 Culvert km 12',
    });
    expect(culvertPlan.emergencyFirst?.id).toBe('emergency_services_112');
    expect(culvertPlan.primaryAuthority.id).toBe('corridor_nhai_railways');
    expect(culvertPlan.parallelAuthorities.map((a) => a.id)).toContain('municipal_swd_works');

    const chemicalPlan = resolveRoutingPlan({
      categoryId: 'suspected_toxic_or_industrial_discharge',
      stateCode: 'GJ',
      serviceAreaId: 'private_campus_or_estate',
      district: 'Ahmedabad',
      wardOrZone: 'Industrial Estate Gate',
      landmark: 'East Outfall Channel',
    });
    expect(chemicalPlan.primaryAuthority.id).toBe('private_or_campus_operator');
    expect(chemicalPlan.parallelAuthorities.map((a) => a.id)).toContain('spcb_pcc_pollution');
  });

  it('never recommends unsafe cleanup instructions anywhere in safety guidance', () => {
    const combined = [
      ...SAFE_EVIDENCE_CHECKLIST.common,
      ...Object.values(SAFE_EVIDENCE_CHECKLIST.byCategory).flat(),
    ]
      .join(' ')
      .toLowerCase();

    for (const forbidden of [
      'enter the sewer',
      'go inside the drain',
      'lift the manhole',
      'pour bleach',
      'pour acid',
      'clear it yourself',
      'unblock it yourself',
      'wade into',
    ]) {
      expect(combined).not.toContain(forbidden);
    }

    const neverDoText = SAFE_EVIDENCE_CHECKLIST.neverDo.join(' ').toLowerCase();
    expect(neverDoText).toContain('never enter a sewer');
    expect(neverDoText).toContain('never lift');
    expect(neverDoText).toContain('never wade');
    expect(neverDoText).toContain('never pour bleach');
  });
});

describe('incomplete location reports & duplicate complaint detection', () => {
  it('flags missing and vague locations while still allowing local draft saving', () => {
    const missing = evaluateLocationCompleteness({ district: '', wardOrZone: '', landmark: '' });
    expect(missing.status).toBe(LOCATION_COMPLETENESS.INCOMPLETE_NEEDS_LOCATION);
    expect(missing.readyForOfficialDispatch).toBe(false);
    expect(missing.canSaveAsDraft).toBe(true);
    expect(missing.missingFields.length).toBeGreaterThanOrEqual(3);

    const vague = evaluateLocationCompleteness({
      district: 'Pune',
      wardOrZone: 'Ward 5',
      landmark: 'near park',
    });
    expect(vague.status).toBe(LOCATION_COMPLETENESS.PARTIAL_DRAFT);
    expect(vague.readyForOfficialDispatch).toBe(false);
    expect(vague.warnings.length).toBeGreaterThan(0);

    const complete = evaluateLocationCompleteness({
      district: 'Pune',
      wardOrZone: 'Ward 5',
      landmark: 'Outside Shivaji Nagar Bus Depot Gate',
    });
    expect(complete.status).toBe(LOCATION_COMPLETENESS.COMPLETE_COARSE);
    expect(complete.readyForOfficialDispatch).toBe(true);
  });

  it('detects likely duplicate complaints by category, ward, landmark, coords, and date window', () => {
    const matches = detectDuplicateReports(
      {
        id: 'new-1',
        categoryId: 'sewage_overflow',
        stateCode: 'DL',
        district: 'Central Delhi (Synthetic)',
        wardOrZone: 'Sample Ward 12',
        landmark: 'East Bus Stand Junction',
        title: 'Overflowing manhole at East Bus Stand',
        approxCoords: { lat: 28.63, lng: 77.22, precision: 'coarse_2dp' },
        observedDate: '2026-12-29',
      },
      SYNTHETIC_SAMPLE_REPORTS,
    );

    expect(matches.length).toBe(1);
    expect(matches[0].report.id).toBe('sample-sewage-1');
    expect(matches[0].confidence).toBe('high');
    expect(matches[0].recommendedAction).toBe('link_followup');

    // Distinct district/category should not falsely collide
    const nonMatches = detectDuplicateReports(
      {
        id: 'new-2',
        categoryId: 'suspected_toxic_or_industrial_discharge',
        stateCode: 'TN',
        district: 'Chennai',
        wardOrZone: 'Ward 9',
        landmark: 'Harbour Road Gate',
        title: 'Chemical foam near culvert',
        approxCoords: null,
        observedDate: '2026-12-30',
      },
      SYNTHETIC_SAMPLE_REPORTS,
    );
    expect(nonMatches).toEqual([]);
  });
});

describe('privacy, exports, status history, and storage resilience', () => {
  it('redacts sensitive text, validates masked refs, rounds coordinates, and checks attachment names', () => {
    const redacted = redactSensitiveText(
      'Call 9876543210 or mail test@example.com; flat no 12B, complainant: Ravi Kumar, Aadhaar 2345 6789 0123, gps 28.613939, 77.209021, otp=123456, pay me name@upi',
    );
    expect(redacted.hadRedactions).toBe(true);
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('test@example.com');
    expect(redacted.text).not.toContain('2345 6789 0123');
    expect(redacted.text).not.toContain('28.613939');
    expect(redacted.text).not.toContain('123456');
    expect(redacted.text).not.toContain('name@upi');
    expect(redacted.text).not.toContain('Ravi Kumar');

    expect(validateMaskedReference('DJB-***4821').valid).toBe(true);
    expect(validateMaskedReference('123456789012').valid).toBe(false);
    expect(validateMaskedReference('test@example.com').valid).toBe(false);

    expect(roundCoordinatesForPrivacy(28.613939, 77.209021, 'omit')).toBeNull();
    expect(roundCoordinatesForPrivacy(28.613939, 77.209021, 'coarse_2dp')).toEqual({
      lat: 28.61,
      lng: 77.21,
      precision: 'coarse_2dp',
    });
    expect(roundCoordinatesForPrivacy(28.613939, 77.209021, 'approx_3dp')).toEqual({
      lat: 28.614,
      lng: 77.209,
      precision: 'approx_3dp',
    });
    expect(roundCoordinatesForPrivacy(51.5072, -0.1276, 'coarse_2dp')).toBeNull();

    expect(checkAttachmentNameSafety('drain.jpg').ok).toBe(true);
    expect(checkAttachmentNameSafety('payload.svg').ok).toBe(false);
    expect(checkAttachmentNameSafety('photo.jpg.exe').ok).toBe(false);
  });

  it('neutralizes CSV formulas, strips forbidden keys, and never marks reports officially submitted', () => {
    expect(escapeCsvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');

    const created = createLocalReportRecord({
      title: '=SUM(1,2) Manhole overflow',
      categoryId: 'sewage_overflow',
      stateCode: 'DL',
      district: 'Central Delhi',
      wardOrZone: 'Ward 8',
      landmark: 'Outside Metro Gate 2',
      approxCoords: { lat: 28.63, lng: 77.22, precision: 'coarse_2dp' },
      includeCoordsInExport: false,
      summary: 'Contact 9876543210 if needed.',
      nowIso: '2026-12-30T10:00:00.000Z',
    });
    expect(created.officiallySubmitted).toBe(false);
    expect(created.officiallyVerified).toBe(false);
    expect(created.summary).not.toContain('9876543210');

    const updated = appendStatusEvent(created, {
      status: 'reopened_recurred',
      note: 'Overflow returned; call 9876543210',
      timestamp: '2026-12-30T12:00:00.000Z',
    });
    expect(updated.statusHistory).toHaveLength(3); // reopened + init + redaction system_check
    expect(updated.statusHistory[0].note).not.toContain('9876543210');
    expect(updated.officiallySubmitted).toBe(false);

    const draft = buildSafeDispatchDraft(updated);
    expect(draft).toContain('NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY');
    expect(draft).toContain('Coordinates: Omitted');

    const csv = buildSafeCsvExport([updated]);
    expect(csv).toContain('"\'=SUM(1,2) Manhole overflow"');
    expect(csv).toContain('"omitted"');

    const json = JSON.parse(buildSafeJsonExport([updated]));
    expect(json.reports[0].approxCoords).toBeNull();
    expect(json.reports[0].officiallySubmitted).toBe(false);

    expect(stripForbiddenKeys({ a: 1, phone: '9876543210', nested: { otp: '1111', ok: true } }))
      .toEqual({ a: 1, nested: { ok: true } });
  });

  it('handles storage save/load, corrupt JSON recovery, quota errors, and schema migration', () => {
    const mockStorage = createMemoryStorage({ [STORAGE_KEY]: '{not valid json' });
    const recovered = loadWorkspaceState(mockStorage);
    expect(recovered.recoveredFromCorrupt).toBe(true);
    expect(recovered.state.reports).toEqual([]);

    const saved = saveWorkspaceState({ reports: [SYNTHETIC_SAMPLE_REPORTS[0]] }, mockStorage);
    expect(saved.ok).toBe(true);
    const loaded = loadWorkspaceState(mockStorage);
    expect(loaded.state.reports).toHaveLength(1);

    const quotaStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const fallbackSave = saveWorkspaceState({ reports: [SYNTHETIC_SAMPLE_REPORTS[0]] }, quotaStorage);
    expect(fallbackSave.ok).toBe(false);
    expect(fallbackSave.storageMode).toBe('memory');

    expect(clearWorkspaceState(mockStorage).ok).toBe(true);
    const migrated = migrateReportToCurrentVersion({ title: 'Old item' });
    expect(migrated.officiallySubmitted).toBe(false);
    expect(migrated.statusHistory).toHaveLength(1);
  });
});
