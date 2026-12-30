import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  INITIAL_DRAFT,
  analyzeTextPrivacy,
  buildComplaintDraft,
  clearDraft,
  evaluateSourceFreshness,
  loadDraft,
  mapComplaintAuthorities,
  safeOfficialUrl,
  saveDraft,
  validateCustomSource,
  validateStep,
} from './engine.js';
import { GUIDE_META, OFFICIAL_SOURCES } from './data.js';

const REF_DATE = '2026-12-30';

describe('publicBuildingAccessibilityComplaintGuide engine', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('accepts only clean HTTPS gov.in and nic.in URLs without query parameters', () => {
    expect(safeOfficialUrl('https://ccpdcourt.gov.in/')).toBe('https://ccpdcourt.gov.in/');
    expect(safeOfficialUrl('https://ccpd.nic.in/guidance')).toBe('https://ccpd.nic.in/guidance');
    expect(safeOfficialUrl('http://pgportal.gov.in/')).toBe('');
    expect(safeOfficialUrl('https://pgportal.gov.in/?token=123')).toBe('');
    expect(safeOfficialUrl('https://pgportal.gov.in/#section')).toBe('');
    expect(safeOfficialUrl('https://example.com/gov.in')).toBe('');
    expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(safeOfficialUrl('https://user:pass@pgportal.gov.in/')).toBe('');
  });

  it('classifies source freshness for fresh, aging, outdated, unavailable, and invalid dates', () => {
    const base = {
      url: 'https://pgportal.gov.in/',
      availability: 'available',
    };

    expect(evaluateSourceFreshness({ ...base, lastVerified: '2026-12-20' }, REF_DATE).status).toBe('fresh');
    expect(evaluateSourceFreshness({ ...base, lastVerified: '2026-09-15' }, REF_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness({ ...base, lastVerified: '2026-01-01' }, REF_DATE).status).toBe('outdated');
    expect(evaluateSourceFreshness({ ...base, lastVerified: '2027-01-05' }, REF_DATE).status).toBe('unknown_date');
    expect(evaluateSourceFreshness({ ...base, lastVerified: '' }, REF_DATE).status).toBe('unknown_date');
    expect(
      evaluateSourceFreshness({ ...base, availability: 'unavailable', lastVerified: REF_DATE }, REF_DATE).status,
    ).toBe('unavailable');
    expect(
      evaluateSourceFreshness({ url: 'https://bad-domain.example/', availability: 'available', lastVerified: REF_DATE }, REF_DATE).status,
    ).toBe('unavailable');
    expect(evaluateSourceFreshness(null, REF_DATE).status).toBe('unavailable');
  });

  it('detects and redacts sensitive details while leaving plain factual text untouched', () => {
    const factual = 'Main entrance has 3 concrete steps with no ramp or handrail, and the pin board is too high.';
    const cleanCheck = analyzeTextPrivacy(factual);
    expect(cleanCheck.changed).toBe(false);
    expect(cleanCheck.flags).toHaveLength(0);

    const sensitive =
      'Call 9876543210, email user@example.com, Aadhaar 1234 5678 9012, UDID: MH123456, Flat 12B, lat 18.5204, OTP: 445566, PIN: 1234, GRV-2026-99.';
    const masked = analyzeTextPrivacy(sensitive);
    expect(masked.changed).toBe(true);
    expect(masked.redacted).not.toContain('9876543210');
    expect(masked.redacted).not.toContain('user@example.com');
    expect(masked.redacted).not.toContain('1234 5678 9012');
    expect(masked.redacted).not.toContain('MH123456');
    expect(masked.redacted).not.toContain('445566');
    expect(masked.redacted).not.toContain('GRV-2026-99');
    expect(masked.flags.length).toBeGreaterThanOrEqual(4);
  });

  it('maps authorities accurately for central, verified state, unverified state, PSU, and unsure operators', () => {
    const central = mapComplaintAuthorities({
      barrierType: 'service_counter',
      operatorType: 'central',
      state: 'Delhi',
    });
    expect(central.primaryAuthority.level).toContain('Central Government');
    expect(central.sources.some((s) => s.id === 'ccpd-online-portal')).toBe(true);

    const mh = mapComplaintAuthorities({
      barrierType: 'toilet',
      operatorType: 'municipal',
      state: 'Maharashtra',
    });
    expect(mh.hasVerifiedStateLinks).toBe(true);
    expect(mh.sources.some((s) => s.id === 'mh-commissioner-pwd')).toBe(true);

    const unverifiedState = mapComplaintAuthorities({
      barrierType: 'entrance',
      operatorType: 'state',
      state: 'Karnataka',
    });
    expect(unverifiedState.hasVerifiedStateLinks).toBe(false);
    expect(unverifiedState.jurisdictionNote).toContain('not pre-verified');
    expect(unverifiedState.sources.some((s) => s.id === 'mh-commissioner-pwd')).toBe(false);

    const psu = mapComplaintAuthorities({
      barrierType: 'building',
      operatorType: 'psu_statutory',
      state: 'Tamil Nadu',
    });
    expect(psu.primaryAuthority.role).toContain('Nodal Grievance Officer');

    const unsure = mapComplaintAuthorities({
      barrierType: 'signage',
      operatorType: 'unsure',
      state: 'Assam',
    });
    expect(unsure.primaryAuthority.level).toBe('Operator not yet confirmed');
  });

  it('includes an explicit unavailable official channel entry without inventing a broken URL', () => {
    const unavailable = OFFICIAL_SOURCES.find((s) => s.id === 'sugamya-bharat-web-status');
    expect(unavailable).toBeDefined();
    expect(unavailable.availability).toBe('unavailable');
    expect(unavailable.url).toBe('');
    expect(evaluateSourceFreshness(unavailable, REF_DATE).status).toBe('unavailable');
  });

  it('validates step 1, step 2, and optional custom official sources', () => {
    const step1Errors = validateStep(0, INITIAL_DRAFT, REF_DATE);
    expect(step1Errors.state).toBeTruthy();
    expect(step1Errors.districtOrCity).toBeTruthy();
    expect(step1Errors.buildingLabel).toBeTruthy();

    const step1Ok = validateStep(
      0,
      {
        ...INITIAL_DRAFT,
        state: 'Maharashtra',
        districtOrCity: 'Pune',
        buildingLabel: 'District Library',
        approximateArea: 'Near Central Bus Stand',
      },
      REF_DATE,
    );
    expect(step1Ok).toEqual({});

    const step2Errors = validateStep(
      1,
      {
        ...INITIAL_DRAFT,
        observedDate: '2027-01-10',
        description: 'Call 9876543210 because ramp is missing at the entrance.',
      },
      REF_DATE,
    );
    expect(step2Errors.observedDate).toContain('future');
    expect(step2Errors.description).toContain('Sensitive details');

    const badCustom = validateCustomSource(
      {
        title: 'Local Notice',
        authority: 'Municipal Office',
        url: 'https://unofficial.example.com/form',
        lastVerified: '2026-12-20',
        status: 'available',
      },
      REF_DATE,
    );
    expect(badCustom.customSourceUrl).toBeTruthy();

    const unavailableCustomOk = validateCustomSource(
      {
        title: 'Old Ward Portal',
        authority: 'Municipal Office',
        url: '',
        lastVerified: '2026-12-20',
        status: 'unavailable',
      },
      REF_DATE,
    );
    expect(unavailableCustomOk).toEqual({});
  });

  it('builds a redacted complaint draft containing official URLs, dates, and non-guarantee notices', () => {
    const draft = {
      ...INITIAL_DRAFT,
      barrierType: 'toilet',
      operatorType: 'municipal',
      state: 'Maharashtra',
      districtOrCity: 'Pune',
      buildingLabel: 'City Library',
      observedDate: '2026-12-28',
      description: 'Accessible washroom door is locked and contact 9876543210 was printed outside.',
      evidenceChecked: ['date_location'],
      customSource: {
        title: 'Municipal Notice',
        authority: 'Pune Municipal Corp',
        url: 'https://pmc.gov.in/',
        lastVerified: '2026-12-29',
        status: 'available',
      },
    };
    const mapping = mapComplaintAuthorities(draft);
    const text = buildComplaintDraft(draft, mapping, REF_DATE);

    expect(text).toContain('LOCAL DRAFT ONLY');
    expect(text).not.toContain('9876543210');
    expect(text).toContain('[REDACTED_PHONE]');
    expect(text).toContain('https://depwd.maharashtra.gov.in/en/organization/commissionerate-for-persons-with-disabilities-maharashtra-state-pune/');
    expect(text).toContain('last verified: 2026-12-26');
    expect(text).toContain('[User-entered, unverified]');
    expect(text).toContain('does not guarantee inspection, remediation, or any response timeline');
  });

  it('saves, loads, clears, and safely handles corrupted or unavailable localStorage', () => {
    const mockStore = new Map();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key) => (mockStore.has(key) ? mockStore.get(key) : null),
        setItem: (key, val) => mockStore.set(key, val),
        removeItem: (key) => mockStore.delete(key),
      },
    });

    const saved = saveDraft({
      ...INITIAL_DRAFT,
      state: 'Maharashtra',
      districtOrCity: 'Pune',
      buildingLabel: 'City Office',
      description: 'Ramp missing and email test@example.com should be redacted.',
    });
    expect(saved.ok).toBe(true);

    const loaded = loadDraft();
    expect(loaded.ok).toBe(true);
    expect(loaded.draft.state).toBe('Maharashtra');
    expect(loaded.draft.description).not.toContain('test@example.com');

    mockStore.set(GUIDE_META.storageKey, '{not valid json');
    const corrupt = loadDraft();
    expect(corrupt.ok).toBe(false);
    expect(corrupt.error).toContain('corrupted');

    mockStore.set(GUIDE_META.storageKey, JSON.stringify({ schemaVersion: 99, data: {} }));
    const badVersion = loadDraft();
    expect(badVersion.ok).toBe(false);
    expect(badVersion.error).toContain('unsupported format');

    expect(clearDraft().ok).toBe(true);
    expect(mockStore.has(GUIDE_META.storageKey)).toBe(false);

    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('quota exceeded');
        },
        removeItem: () => {
          throw new Error('blocked');
        },
      },
    });
    expect(saveDraft(INITIAL_DRAFT).ok).toBe(false);
    expect(loadDraft().ok).toBe(false);
    expect(clearDraft().ok).toBe(false);
    vi.unstubAllGlobals();
  });
});
