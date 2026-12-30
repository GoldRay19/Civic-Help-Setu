// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OFFICIAL_DIRECTORY_RECORDS,
  VERIFIED_STATE_PORTALS,
} from './catalog.js';
import {
  CATEGORY_IDS,
  STORAGE_KEY,
  validateCommunityLeadInput,
} from './schema.js';
import {
  ALLOWED_OFFICIAL_HOSTS,
  buildSafeMailtoHref,
  buildSafeTelHref,
  escapeCsvCell,
  sanitizeLeadUrl,
  sanitizeOfficialUrl,
  screenAndRedactText,
  toSafeExportRecord,
} from './privacy.js';
import {
  buildCsvContactSheet,
  buildDirectoryViewModel,
  buildJsonContactSheet,
  buildPlainTextContactSheet,
  detectDuplicateListings,
  evaluateRecordFreshness,
  filterDirectoryRecords,
} from './directoryEngine.js';
import {
  clearDirectoryState,
  loadDirectoryState,
  saveDirectoryState,
} from './storage.js';

const REF_DATE = '2026-12-30';

describe('official catalog integrity (#8036)', () => {
  it('covers all 5 required assistance categories with unique IDs', () => {
    const ids = OFFICIAL_DIRECTORY_RECORDS.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);

    const presentCategories = new Set(OFFICIAL_DIRECTORY_RECORDS.map((r) => r.category));
    for (const category of CATEGORY_IDS) {
      expect(presentCategories.has(category), `missing category ${category}`).toBe(true);
    }
  });

  it('uses only credential-free HTTPS allowlisted official URLs or explicit null', () => {
    const allowed = new Set(ALLOWED_OFFICIAL_HOSTS);
    for (const record of OFFICIAL_DIRECTORY_RECORDS) {
      if (record.sourceUrl !== null) {
        expect(sanitizeOfficialUrl(record.sourceUrl), record.id).not.toBe('');
        const parsed = new URL(record.sourceUrl);
        expect(parsed.protocol).toBe('https:');
        expect(allowed.has(parsed.hostname.toLowerCase())).toBe(true);
      }
      expect(record.isUserSubmitted).toBe(false);
    }
    for (const portal of VERIFIED_STATE_PORTALS) {
      if (portal.url !== null) {
        expect(sanitizeOfficialUrl(portal.url), portal.state).not.toBe('');
      }
    }
  });

  it('has zero unintended duplicate listings in the curated official catalog', () => {
    const report = detectDuplicateListings(OFFICIAL_DIRECTORY_RECORDS);
    expect(report.duplicatePairCount).toBe(0);
  });

  it('marks unavailable live sources honestly instead of inventing addresses or dates', () => {
    const unavailable = OFFICIAL_DIRECTORY_RECORDS.filter(
      (r) => r.verificationStatus === 'unavailable'
    );
    expect(unavailable.length).toBeGreaterThanOrEqual(3);
    for (const item of unavailable) {
      expect(item.sourceUrl).toBeNull();
      expect(item.lastVerifiedDate).toBeNull();
    }
  });
});

describe('privacy, victim-safety, URL, and CSV protections', () => {
  it('blocks unofficial or non-HTTPS URLs from sanitizeOfficialUrl', () => {
    expect(sanitizeOfficialUrl('http://ndma.gov.in/')).toBe('');
    expect(sanitizeOfficialUrl('https://user:pass@ndma.gov.in/')).toBe('');
    expect(sanitizeOfficialUrl('https://example.com/fake-relief')).toBe('');
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeOfficialUrl('https://ndma.gov.in/guidelines?token=secret#frag')).toBe(
      'https://ndma.gov.in/guidelines'
    );
  });

  it('strips query/fragment on unverified lead URLs and rejects unsafe schemes', () => {
    expect(sanitizeLeadUrl('https://relief-example.org/info?ref=123#top')).toBe(
      'https://relief-example.org/info'
    );
    expect(sanitizeLeadUrl('http://relief-example.org/info')).toBe('');
    expect(sanitizeLeadUrl('data:text/html,hi')).toBe('');
  });

  it('builds safe tel and mailto links only', () => {
    expect(buildSafeTelHref('+91-11-26701728')).toBe('tel:+911126701728');
    expect(buildSafeTelHref('javascript:112')).toBe('');
    expect(buildSafeMailtoHref('controlroom@ndma.gov.in')).toBe('mailto:controlroom@ndma.gov.in');
    expect(buildSafeMailtoHref('bad@@example.org')).toBe('');
  });

  it('redacts PII and flags victim identities, casualty counts, and unsafe entry wording', () => {
    const pii = screenAndRedactText(
      'Call 9876543210 or email citizen@example.org Aadhaar 1234 5678 9012 OTP: 482910 UPI rahul@okaxis IFSC SBIN0001234 28.6139, 77.2090 name: Asha Devi'
    );
    expect(pii.changed).toBe(true);
    expect(pii.redacted).not.toContain('9876543210');
    expect(pii.redacted).not.toContain('citizen@example.org');
    expect(pii.redacted).not.toContain('1234 5678 9012');
    expect(pii.redacted).not.toContain('482910');
    expect(pii.redacted).not.toContain('rahul@okaxis');
    expect(pii.redacted).not.toContain('SBIN0001234');
    expect(pii.redacted).not.toContain('28.6139');
    expect(pii.redacted).not.toContain('Asha Devi');

    const casualty = screenAndRedactText('Unconfirmed report: 12 people dead and 3 bodies recovered');
    expect(casualty.hasCasualtyOrVictimRisk).toBe(true);

    const victim = screenAndRedactText('Victim: John Doe found near wing B');
    expect(victim.hasCasualtyOrVictimRisk).toBe(true);

    const unsafe = screenAndRedactText('Volunteers should go inside the damaged building to search');
    expect(unsafe.hasUnsafeEntryAdvice).toBe(true);
  });

  it('neutralizes spreadsheet formula injection (CWE-1236) in CSV cells', () => {
    expect(escapeCsvCell('=CMD|"/c calc"!A0')).toBe('"\'=CMD|""/c calc""!A0"');
    expect(escapeCsvCell('  +SUM(A1:A2)')).toBe("'  +SUM(A1:A2)");
    expect(escapeCsvCell('@evil')).toBe("'@evil");
    expect(escapeCsvCell('-1+1')).toBe("'-1+1");
    expect(escapeCsvCell('plain, value')).toBe('"plain, value"');
  });
});

describe('validateCommunityLeadInput', () => {
  it('accepts valid lead, forces community_lead tier, and strips sensitive notes', () => {
    const res = validateCommunityLeadInput(
      {
        name: 'Municipal School Transit Shelter',
        category: 'temporary_shelter',
        stateCode: 'MH',
        jurisdiction: 'Pune District',
        phone: '020-26123456',
        sourceUrl: 'https://example.org/notice?utm=1',
        lastVerifiedDate: '2026-12-29',
        notes: 'Confirm ramp access. Contact person: Ramesh Kumar 9876543210',
        confirmedNoVictimPii: true,
      },
      { referenceDate: REF_DATE }
    );
    expect(res.valid).toBe(true);
    expect(res.sanitized.tier).toBe('community_lead');
    expect(res.sanitized.verificationStatus).toBe('unverified_lead');
    expect(res.sanitized.sourceUrl).toBe('https://example.org/notice');
    expect(res.sanitized.serviceDescription).not.toContain('9876543210');
    expect(res.sanitized.serviceDescription).not.toContain('Ramesh Kumar');
    expect(res.safetyWarnings.length).toBeGreaterThan(0);
  });

  it('rejects victim identities, unverified casualty claims, future dates, and missing PII confirmation', () => {
    const res = validateCommunityLeadInput(
      {
        name: 'Desk',
        category: 'relief_desk',
        jurisdiction: 'Zone 2',
        lastVerifiedDate: '2027-01-05',
        notes: 'Death toll: 5 reported here',
        confirmedNoVictimPii: false,
      },
      { referenceDate: REF_DATE }
    );
    expect(res.valid).toBe(false);
    expect(res.errors.notes).toBeTruthy();
    expect(res.errors.lastVerifiedDate).toBeTruthy();
    expect(res.errors.confirmedNoVictimPii).toBeTruthy();
  });
});

describe('stale relief locations evaluation', () => {
  it('applies tight staleness thresholds for temporary shelters, relief desks, and community leads', () => {
    const freshShelter = evaluateRecordFreshness(
      { category: 'temporary_shelter', tier: 'official_confirmed', lastVerifiedDate: '2026-12-29', locationStatus: 'confirm_locally' },
      REF_DATE
    );
    expect(freshShelter.status).toBe('fresh');
    expect(freshShelter.isStale).toBe(false);

    const agingShelter = evaluateRecordFreshness(
      { category: 'temporary_shelter', tier: 'official_confirmed', lastVerifiedDate: '2026-12-28', locationStatus: 'confirm_locally' },
      REF_DATE
    );
    expect(agingShelter.status).toBe('aging');
    expect(agingShelter.isAging).toBe(true);

    const staleShelter = evaluateRecordFreshness(
      { category: 'temporary_shelter', tier: 'official_confirmed', lastVerifiedDate: '2026-12-25', locationStatus: 'confirm_locally' },
      REF_DATE
    );
    expect(staleShelter.status).toBe('stale');
    expect(staleShelter.isStale).toBe(true);
    expect(staleShelter.ageDays).toBe(5);

    const staleLead = evaluateRecordFreshness(
      { category: 'control_room', tier: 'community_lead', lastVerifiedDate: '2026-12-27', locationStatus: 'unverified' },
      REF_DATE
    );
    expect(staleLead.status).toBe('stale');
    expect(staleLead.isStale).toBe(true);

    const staleDesk = evaluateRecordFreshness(
      { category: 'relief_desk', tier: 'official_routing_guidance', lastVerifiedDate: '2026-12-20', locationStatus: 'confirm_locally' },
      REF_DATE
    );
    expect(staleDesk.status).toBe('stale');
    expect(staleDesk.isStale).toBe(true);
  });

  it('marks relocated, closed, missing-date, future-date, and outdated entries safely', () => {
    expect(
      evaluateRecordFreshness(
        { category: 'temporary_shelter', lastVerifiedDate: REF_DATE, locationStatus: 'relocated' },
        REF_DATE
      ).isStale
    ).toBe(true);

    expect(
      evaluateRecordFreshness(
        { category: 'relief_desk', lastVerifiedDate: REF_DATE, locationStatus: 'closed' },
        REF_DATE
      ).isStale
    ).toBe(true);

    expect(
      evaluateRecordFreshness(
        { category: 'relief_desk', lastVerifiedDate: null, locationStatus: 'confirm_locally' },
        REF_DATE
      ).status
    ).toBe('unverified_date');

    expect(
      evaluateRecordFreshness(
        { category: 'relief_desk', lastVerifiedDate: '2027-02-01', locationStatus: 'confirm_locally' },
        REF_DATE
      ).status
    ).toBe('unverified_date');

    const legacy = OFFICIAL_DIRECTORY_RECORDS.find((r) => r.id === 'legacy-sdrf-norms-2015-20-stale');
    const legacyFreshness = evaluateRecordFreshness(legacy, REF_DATE);
    expect(legacyFreshness.status).toBe('stale');
    expect(legacyFreshness.isStale).toBe(true);
  });
});

describe('duplicate listing detection', () => {
  it('flags exact duplicate IDs, non-shortcode phones, identical normalized names, fuzzy names, and cross-tier matches', () => {
    const records = [
      {
        id: 'official-a',
        name: 'NDMA Control Room',
        category: 'control_room',
        tier: 'official_confirmed',
        stateCodes: ['ALL'],
        phones: ['+91-11-26701728'],
        sourceUrl: 'https://ndma.gov.in/',
      },
      {
        id: 'lead-dup-phone',
        name: 'Central Disaster Helpline Copy',
        category: 'control_room',
        tier: 'community_lead',
        stateCodes: ['DL'],
        phones: ['011 2670 1728'],
        sourceUrl: null,
      },
      {
        id: 'shelter-1',
        name: 'Ward 4 Community Hall Shelter',
        category: 'temporary_shelter',
        tier: 'community_lead',
        stateCodes: ['MH'],
        phones: [],
      },
      {
        id: 'shelter-2',
        name: 'Ward 4 Community Hall Temporary Shelter',
        category: 'temporary_shelter',
        tier: 'community_lead',
        stateCodes: ['MH'],
        phones: [],
      },
      {
        id: 'exact-id-1',
        name: 'Unique Desk Alpha',
        category: 'relief_desk',
        tier: 'community_lead',
        stateCodes: ['UP'],
        phones: [],
      },
      {
        id: 'exact-id-1',
        name: 'Unique Desk Beta',
        category: 'relief_desk',
        tier: 'community_lead',
        stateCodes: ['UP'],
        phones: [],
      },
    ];

    const report = detectDuplicateListings(records);
    expect(report.duplicatePairCount).toBe(3);

    expect(report.flagsByRecordId['lead-dup-phone'].isDuplicate).toBe(true);
    expect(report.flagsByRecordId['lead-dup-phone'].isCrossTier).toBe(true);
    const crossGroup = report.groups.find((g) => g.isCrossTier);
    expect(crossGroup.primaryId).toBe('official-a');
    expect(crossGroup.duplicateIds).toContain('lead-dup-phone');

    expect(report.flagsByRecordId['shelter-1'].isDuplicate).toBe(true);
    expect(report.flagsByRecordId['shelter-2'].isDuplicate).toBe(true);
    expect(report.flagsByRecordId['exact-id-1'].isDuplicate).toBe(true);
  });

  it('does not falsely flag unrelated official records sharing pan-India shortcodes (112, 1070, 1077)', () => {
    const report = detectDuplicateListings([
      {
        id: 'a',
        name: 'Delhi Disaster Authority',
        category: 'control_room',
        tier: 'official_confirmed',
        stateCodes: ['DL'],
        phones: ['112', '1077'],
      },
      {
        id: 'b',
        name: 'Gujarat State Authority',
        category: 'control_room',
        tier: 'official_confirmed',
        stateCodes: ['GJ'],
        phones: ['112', '1070', '1077'],
      },
    ]);
    expect(report.duplicatePairCount).toBe(0);
  });
});

describe('filtering, summaries, and contact-sheet exports', () => {
  const lead = {
    id: 'lead-1',
    name: '=FORMULA Ward Relief Desk',
    category: 'relief_desk',
    tier: 'community_lead',
    stateCodes: ['DL'],
    jurisdiction: 'Central Delhi',
    serviceDescription: 'Community desk — verify before travelling.',
    phones: ['011-23456789'],
    sourceUrl: 'https://example.org/desk',
    issuingAuthority: 'Community-submitted lead',
    lastVerifiedDate: '2026-12-20',
    verificationStatus: 'unverified_lead',
    locationStatus: 'unverified',
    isUserSubmitted: true,
  };

  it('separates confirmed official counts from community leads and filters by state/category/freshness', () => {
    const vm = buildDirectoryViewModel(OFFICIAL_DIRECTORY_RECORDS, [lead], {
      referenceDate: REF_DATE,
    });
    expect(vm.summary.communityLeadCount).toBe(1);
    expect(vm.summary.staleLeadCount).toBe(1);
    expect(vm.summary.officialTotalCount).toBe(OFFICIAL_DIRECTORY_RECORDS.length);

    const dlShelters = filterDirectoryRecords(vm.official, {
      stateCode: 'DL',
      category: 'temporary_shelter',
    });
    expect(dlShelters.length).toBeGreaterThanOrEqual(2);
    expect(dlShelters.every((r) => r.category === 'temporary_shelter')).toBe(true);

    const staleOnly = filterDirectoryRecords(vm.official, { freshness: 'aging_or_stale' });
    expect(staleOnly.some((r) => r.id === 'legacy-sdrf-norms-2015-20-stale')).toBe(true);

    const empty = filterDirectoryRecords(vm.official, { query: 'zzzz-no-such-desk-xyz' });
    expect(empty).toHaveLength(0);
  });

  it('excludes community leads by default and marks/sanitizes them when explicitly included', () => {
    const vm = buildDirectoryViewModel(OFFICIAL_DIRECTORY_RECORDS, [lead], {
      referenceDate: REF_DATE,
    });

    const txtDefault = buildPlainTextContactSheet({
      officialRecords: vm.official,
      communityLeads: vm.leads,
      includeCommunityLeads: false,
      referenceDate: REF_DATE,
    });
    expect(txtDefault).toContain('Do not enter damaged structures');
    expect(txtDefault).toContain('112');
    expect(txtDefault).not.toContain('FORMULA Ward Relief Desk');

    const txtWithLeads = buildPlainTextContactSheet({
      officialRecords: vm.official,
      communityLeads: vm.leads,
      includeCommunityLeads: true,
      referenceDate: REF_DATE,
    });
    expect(txtWithLeads).toContain('[UNVERIFIED LEAD]');
    expect(txtWithLeads).toContain('STALE:');

    const csv = buildCsvContactSheet({
      officialRecords: vm.official,
      communityLeads: vm.leads,
      includeCommunityLeads: true,
    });
    expect(csv).not.toMatch(/,\s*=FORMULA/);

    const json = JSON.parse(
      buildJsonContactSheet({
        officialRecords: vm.official,
        communityLeads: vm.leads,
        includeCommunityLeads: true,
        referenceDate: REF_DATE,
      })
    );
    expect(json.isGovernmentService).toBe(false);
    expect(json.includesUnverifiedCommunityLeads).toBe(true);
    expect(json.communityLeads).toHaveLength(1);

    const blockedVictimLead = toSafeExportRecord(
      {
        ...lead,
        serviceDescription: 'Victim: Test Person reported deceased',
      },
      { allowCommunityLeads: true }
    );
    expect(blockedVictimLead).toBeNull();
  });
});

describe('storage.js resilience and memory-only default', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearDirectoryState();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('stays memory-only when consent is false and clears localStorage immediately', () => {
    const res = saveDirectoryState({
      consentToStoreLocally: false,
      filters: { category: 'control_room', stateCode: 'DL', freshness: 'all', query: '' },
      communityLeads: [],
    });
    expect(res.persisted).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('persists and reloads opt-in state and recovers from corrupt JSON, bad schema, and quota errors', () => {
    const saved = saveDirectoryState({
      consentToStoreLocally: true,
      filters: { category: 'relief_desk', stateCode: 'MH', freshness: 'all', query: 'DDMA' },
      communityLeads: [],
    });
    expect(saved.persisted).toBe(true);

    const loaded = loadDirectoryState({ referenceDate: REF_DATE });
    expect(loaded.state.consentToStoreLocally).toBe(true);
    expect(loaded.state.filters.stateCode).toBe('MH');

    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const corrupt = loadDirectoryState({ referenceDate: REF_DATE });
    expect(corrupt.state.consentToStoreLocally).toBe(false);
    expect(corrupt.storageNotice).not.toBe('');

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 99 }));
    const mismatch = loadDirectoryState({ referenceDate: REF_DATE });
    expect(mismatch.state.consentToStoreLocally).toBe(false);
    expect(mismatch.storageNotice).toContain('older or invalid format');

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError');
    });
    const quota = saveDirectoryState({
      consentToStoreLocally: true,
      filters: { category: 'all', stateCode: 'ALL', freshness: 'all', query: '' },
      communityLeads: [],
    });
    expect(quota.persisted).toBe(false);
    expect(quota.storageNotice).toContain('quota exceeded');
  });
});
