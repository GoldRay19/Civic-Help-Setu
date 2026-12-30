import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  assessSourceFreshness,
  buildComplaintDraftText,
  detectDuplicateReports,
  filterOfficialSources,
  resolveEngineeringAuthority,
  summarizeEvidenceReadiness,
  validateCatalogSources,
  validateCoarseLocationCheck,
  validateReportDraft,
} from './engine.js';

const REF_DATE = '2026-12-30';

describe('source freshness and catalog validation (#7863)', () => {
  it('validates the bundled authoritative source catalogue', () => {
    expect(validateCatalogSources(OFFICIAL_SOURCES)).toBe(true);
  });

  it('rejects duplicate IDs, non-HTTPS URLs, and non-allowlisted hosts', () => {
    const base = OFFICIAL_SOURCES[0];
    expect(validateCatalogSources([base, base])).toBe(false);
    expect(validateCatalogSources([{ ...base, sourceUrl: 'http://pmgsy.nic.in/' }])).toBe(false);
    expect(validateCatalogSources([{ ...base, sourceUrl: 'https://example.com/' }])).toBe(false);
    expect(validateCatalogSources([{ ...base, lastVerifiedDate: '2026-13-01' }])).toBe(false);
    expect(validateCatalogSources([{ ...base, publishedDate: 'not-a-date' }])).toBe(false);
  });

  it('classifies freshness boundaries deterministically', () => {
    const base = { ...OFFICIAL_SOURCES[0], availability: 'available' };
    expect(assessSourceFreshness({ ...base, lastVerifiedDate: '2026-12-30' }, REF_DATE).status).toBe('current');
    expect(assessSourceFreshness({ ...base, lastVerifiedDate: '2026-10-01' }, REF_DATE).status).toBe('current'); // 90 days
    expect(assessSourceFreshness({ ...base, lastVerifiedDate: '2026-09-30' }, REF_DATE).status).toBe('aging'); // 91 days
    expect(assessSourceFreshness({ ...base, lastVerifiedDate: '2026-07-03' }, REF_DATE).status).toBe('aging'); // 180 days
    expect(assessSourceFreshness({ ...base, lastVerifiedDate: '2026-07-02' }, REF_DATE).status).toBe('stale'); // 181 days
    expect(assessSourceFreshness({ ...base, lastVerifiedDate: '2027-01-05' }, REF_DATE).status).toBe('future');
    expect(assessSourceFreshness({ ...base, availability: 'unavailable' }, REF_DATE).status).toBe('unavailable');
    expect(assessSourceFreshness({ ...base, sourceUrl: 'https://evil.example/' }, REF_DATE).status).toBe('unavailable');
    expect(assessSourceFreshness({ ...base, lastVerifiedDate: '' }, REF_DATE).status).toBe('unknown');
    expect(assessSourceFreshness(null, REF_DATE).status).toBe('unknown');
  });

  it('filters official sources by query, tier, and freshness status', () => {
    const emarg = filterOfficialSources(OFFICIAL_SOURCES, { query: 'eMARG' }, REF_DATE);
    expect(emarg.some((s) => s.id === 'emarg-portal')).toBe(true);

    const unavailable = filterOfficialSources(OFFICIAL_SOURCES, { freshnessStatus: 'unavailable' }, REF_DATE);
    expect(unavailable.length).toBeGreaterThan(0);
    expect(unavailable.every((s) => s.freshness.status === 'unavailable')).toBe(true);

    const emergency = filterOfficialSources(OFFICIAL_SOURCES, { tier: 'emergency' }, REF_DATE);
    expect(emergency.map((s) => s.id)).toEqual(['erss-112']);

    expect(filterOfficialSources(OFFICIAL_SOURCES, { query: 'zz-no-match-xyz' }, REF_DATE)).toEqual([]);
  });
});

describe('local engineering authority routing (#7863)', () => {
  it('routes PMGSY roads with active DLP to PIU/SRRDA and flags unbundled state details', () => {
    const plan = resolveEngineeringAuthority(
      {
        stateCode: 'MH',
        roadCategoryId: 'pmgsy_road',
        damageTypeId: 'potholes_surface_loss',
        maintenanceStatusId: 'under_dlp',
        urgencyId: 'routine',
      },
      REF_DATE,
    );
    expect(plan.primaryAuthority).toContain('PMGSY');
    expect(plan.sources.some((s) => s.id === 'emarg-portal')).toBe(true);
    expect(plan.sources.some((s) => s.id === 'pmgsy-ommas')).toBe(true);
    expect(plan.hasUnavailableSource).toBe(true);
    expect(plan.unknowns.some((u) => u.includes('Maharashtra'))).toBe(true);
    expect(plan.unknowns.some((u) => u.includes('DLP end date'))).toBe(true);
    expect(plan.emergencyAlert).toBe(false);
  });

  it('routes village Panchayat roads, Zilla Parishad roads, State PWD, and National Highway borders safely', () => {
    const gp = resolveEngineeringAuthority({ stateCode: 'UP', roadCategoryId: 'village_panchayat_road', localBodyTierId: 'gram_panchayat' }, REF_DATE);
    expect(gp.primaryAuthority).toContain('Gram Panchayat');
    expect(gp.sources.some((s) => s.id === 'egramswaraj-portal')).toBe(true);

    const zp = resolveEngineeringAuthority({ stateCode: 'RJ', roadCategoryId: 'zilla_parishad_rural_road' }, REF_DATE);
    expect(zp.primaryAuthority).toContain('Zilla Parishad');

    const pwd = resolveEngineeringAuthority({ stateCode: 'KA', roadCategoryId: 'state_pwd_odr_mdr' }, REF_DATE);
    expect(pwd.primaryAuthority).toContain('Karnataka');
    expect(pwd.unknowns.some((u) => u.includes('not hardcoded'))).toBe(true);

    const nh = resolveEngineeringAuthority({ stateCode: 'BR', roadCategoryId: 'national_highway_border' }, REF_DATE);
    expect(nh.sources.some((s) => s.id === 'nhai-portal')).toBe(true);
    expect(nh.unknowns.some((u) => u.includes('Do not assume'))).toBe(true);
  });

  it('handles unknown road ownership and immediate life-safety hazard escalation', () => {
    const plan = resolveEngineeringAuthority(
      {
        stateCode: 'AS',
        roadCategoryId: 'unknown_road_owner',
        urgencyId: 'immediate_hazard',
      },
      REF_DATE,
    );
    expect(plan.emergencyAlert).toBe(true);
    expect(plan.emergencyMessage).toContain('112');
    expect(plan.sources.some((s) => s.id === 'erss-112')).toBe(true);
    expect(plan.unknowns.some((u) => u.includes('unconfirmed'))).toBe(true);
  });
});

describe('duplicate-report detection (#7863)', () => {
  const existing = [
    {
      id: 'r1',
      stateCode: 'MH',
      district: 'Satara',
      village: 'Wai GP',
      stretchLabel: 'Market culvert to primary school approach road',
      landmark: 'East culvert wall',
      damageTypeId: 'potholes_surface_loss',
      observedDate: '2026-12-20',
    },
  ];

  it('flags high-overlap duplicate with transparent match reasons', () => {
    const matches = detectDuplicateReports(
      {
        id: 'r2',
        stateCode: 'MH',
        district: 'Satara',
        village: 'Wai GP',
        stretchLabel: 'Primary school approach near market culvert',
        landmark: 'Bus shelter culvert wall',
        damageTypeId: 'potholes_surface_loss',
        observedDate: '2026-12-28',
      },
      existing,
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].level).toBe('high');
    expect(matches[0].reasons.length).toBeGreaterThanOrEqual(3);
  });

  it('ignores different districts/states and skips self ID', () => {
    expect(detectDuplicateReports({ ...existing[0], id: 'r1' }, existing)).toEqual([]);
    expect(detectDuplicateReports({ ...existing[0], id: 'r2', district: 'Pune' }, existing)).toEqual([]);
    expect(detectDuplicateReports({ ...existing[0], id: 'r2', stateCode: 'KA' }, existing)).toEqual([]);
    expect(detectDuplicateReports(existing[0], [])).toEqual([]);
  });

  it('distinguishes reports outside the 30-day window or with unrelated stretches', () => {
    const oldMatch = detectDuplicateReports(
      {
        id: 'r3',
        stateCode: 'MH',
        district: 'Satara',
        village: 'Wai GP',
        stretchLabel: 'North canal bridge crossing',
        landmark: 'Water tank',
        damageTypeId: 'culvert_drainage_block',
        observedDate: '2026-12-30',
      },
      existing,
    );
    expect(oldMatch).toEqual([]);

    const olderSameStretch = detectDuplicateReports(
      {
        id: 'r4',
        stateCode: 'MH',
        district: 'Satara',
        village: 'Wai GP',
        stretchLabel: 'Market culvert to primary school approach road',
        landmark: 'East culvert wall',
        damageTypeId: 'potholes_surface_loss',
        observedDate: '2027-03-01',
      },
      existing,
      30,
    );
    expect(olderSameStretch).toHaveLength(1);
    expect(olderSameStretch[0].reasons.some((r) => r.includes('window'))).toBe(false);
  });
});

describe('location, draft validation, readiness, and draft export (#7863)', () => {
  it('validates optional coordinates and warns on excessive GPS precision', () => {
    expect(validateCoarseLocationCheck('', '', true).mode).toBe('gps_unavailable');
    expect(validateCoarseLocationCheck('', '', false).mode).toBe('landmark_only');
    expect(validateCoarseLocationCheck('19.75', '', false).valid).toBe(false);
    expect(validateCoarseLocationCheck('95.0', '75.0', false).valid).toBe(false);

    const precise = validateCoarseLocationCheck('19.751234', '75.713889', false);
    expect(precise.valid).toBe(true);
    expect(precise.coarsePreview).toBe('19.75, 75.71');
    expect(precise.warnings.length).toBeGreaterThan(0);
  });

  it('validates complaint drafts and rejects missing or future values', () => {
    const invalid = validateReportDraft(
      {
        district: '',
        village: 'A',
        stretchLabel: 'ab',
        observedDate: '2027-01-01',
      },
      REF_DATE,
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBe(4);

    const validWithWarn = validateReportDraft(
      {
        district: 'Satara',
        village: 'Wai GP',
        stretchLabel: 'Market road culvert approach',
        observedDate: '2026-12-25',
        photoStatus: 'taken_needs_review',
        summary: 'Call me on 9876543210 regarding this stretch.',
      },
      REF_DATE,
    );
    expect(validWithWarn.valid).toBe(true);
    expect(validWithWarn.warnings.length).toBe(2);
  });

  it('summarizes evidence readiness accurately', () => {
    const empty = summarizeEvidenceReadiness([]);
    expect(empty.readyToPrepare).toBe(false);
    expect(empty.completed).toBe(0);

    const criticalOnly = summarizeEvidenceReadiness([
      'chk_safety_first',
      'chk_road_owner',
      'chk_admin_names',
      'chk_landmarks',
      'chk_photo_privacy',
      'chk_duplicate_check',
      'chk_no_sensitive_data',
    ]);
    expect(criticalOnly.readyToPrepare).toBe(true);
    expect(criticalOnly.completed).toBe(7);
  });

  it('builds a plain-language non-submission draft with redaction and masked ref ID', () => {
    const plan = resolveEngineeringAuthority({ stateCode: 'MH', roadCategoryId: 'pmgsy_road' }, REF_DATE);
    const text = buildComplaintDraftText(
      {
        stateCode: 'MH',
        district: 'Satara',
        block: 'Wai',
        village: 'Wai GP',
        stretchLabel: 'Market culvert road',
        landmark: 'Near school gate',
        roadCategoryId: 'pmgsy_road',
        damageTypeId: 'potholes_surface_loss',
        observedDate: '2026-12-25',
        photoStatus: 'ready_privacy_checked',
        channelId: 'meri_sadak',
        statusId: 'ack_recorded',
        maskedReferenceId: 'MS/2026/123456',
        summary: 'Contact test@example.com or 9876543210',
        boardInfo: 'PMGSY-III MH0102',
      },
      plan,
    );
    expect(text).toContain('NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY');
    expect(text).toContain('****-3456');
    expect(text).not.toContain('test@example.com');
    expect(text).not.toContain('9876543210');
    expect(text).toContain('PMGSY-III MH0102');
  });
});
