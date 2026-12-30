// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  EVACUATION_INSTRUCTIONS,
  GENERAL_PREPAREDNESS_GUIDES,
  NATIONAL_EMERGENCY_CONTACTS,
  PUBLIC_HOSPITAL_DIRECTORIES,
  RELIEF_AND_ALERT_SOURCES,
  RELIEF_SUPPORT_STEPS,
  STATE_JURISDICTIONS,
  TRAPPED_GUIDANCE,
} from './catalog.js';
import {
  auditSafetyOfContent,
  buildOfflineContactCardText,
  deduplicateAdvisories,
  evaluateFreshness,
  processAdvisories,
  resolveJurisdictionDirectory,
} from './engine.js';
import {
  detectFirefightingOrEntryHazard,
  detectOperationalResponderInfo,
  neutralizeFormulaPrefix,
  validateOfficialUrl,
  validatePublicAdvisoryRecord,
} from './privacy.js';
import { SCHEMA_VERSION, STORAGE_KEY, parseIsoDate } from './schema.js';
import {
  clearPersistedCardState,
  loadPersistedCardState,
  savePersistedCardState,
} from './storage.js';
import { COPY } from './translations.js';

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
    _dump: () => Object.fromEntries(store.entries()),
  };
}

describe('catalog integrity and safety invariants', () => {
  it('uses only allowlisted credential-free HTTPS official URLs across the entire catalog', () => {
    const urls = [
      ...NATIONAL_EMERGENCY_CONTACTS.map((c) => c.sourceUrl),
      ...PUBLIC_HOSPITAL_DIRECTORIES.map((h) => h.sourceUrl),
      ...RELIEF_AND_ALERT_SOURCES.map((r) => r.sourceUrl),
      ...EVACUATION_INSTRUCTIONS.map((e) => e.sourceUrl),
      ...GENERAL_PREPAREDNESS_GUIDES.map((g) => g.sourceUrl),
      ...RELIEF_SUPPORT_STEPS.map((r) => r.sourceUrl),
      ...STATE_JURISDICTIONS.flatMap((s) => [s.firePortalUrl, s.reliefPortalUrl]).filter(Boolean),
    ];

    expect(urls.length).toBeGreaterThan(25);
    for (const url of urls) {
      const check = validateOfficialUrl(url);
      expect(check.valid, `Expected allowlisted HTTPS URL for ${url}: ${check.reason}`).toBe(true);
    }
  });

  it('contains zero operational responder details or firefighting/re-entry encouragement', () => {
    const texts = [
      ...EVACUATION_INSTRUCTIONS.flatMap((e) => [e.title, e.detail]),
      ...TRAPPED_GUIDANCE,
      ...GENERAL_PREPAREDNESS_GUIDES.flatMap((g) => [g.title, g.detail]),
      ...RELIEF_SUPPORT_STEPS.flatMap((r) => [r.title, r.detail]),
      ...Object.values(COPY).flatMap((c) => [
        c.emergencyBannerTitle,
        c.emergencyBannerBody,
        ...c.summaryBullets,
        ...c.doNotBullets,
      ]),
    ];

    for (const text of texts) {
      expect(detectOperationalResponderInfo(text), `Ops info leak in: ${text}`).toEqual([]);
      expect(detectFirefightingOrEntryHazard(text), `Unsafe instruction in: ${text}`).toEqual([]);
    }
  });

  it('never fabricates direct district fire/DEOC phone numbers or hospital availability', () => {
    for (const state of STATE_JURISDICTIONS) {
      for (const dist of state.districts) {
        expect(dist.directFireContact).toBeNull();
        expect(dist.directDeocContact).toBeNull();
        expect(dist.localHospitalNote).toBeNull();
      }
    }
  });
});

describe('URL, date, and content safety validators', () => {
  it('rejects HTTP, javascript:, credentials, and non-allowlisted domains', () => {
    expect(validateOfficialUrl('http://ndma.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@ndma.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://unofficial-rumors.example.com/fire').valid).toBe(false);
    expect(validateOfficialUrl('https://sachet.ndma.gov.in/').valid).toBe(true);
  });

  it('rejects rollover calendar dates', () => {
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-12-30')).not.toBeNull();
  });

  it('blocks unverified incidents, operational details, firefighting tactics, entry encouragement, and PII', () => {
    const unverified = validatePublicAdvisoryRecord({
      id: 'u1',
      title: 'Market smoke rumor',
      summary: 'Heard someone saw smoke.',
      jurisdiction: 'Delhi',
      issuingAuthority: 'Social media',
      sourceUrl: 'https://sachet.ndma.gov.in/',
      issuedAt: '2026-12-30T09:00:00Z',
      isVerifiedOfficial: false,
    });
    expect(unverified.allowed).toBe(false);

    const ops = validatePublicAdvisoryRecord({
      id: 'u2',
      title: 'Sector 4 fire notice',
      summary: 'Use VHF 156.2 MHz and shift roster 12 crew strength; keybox PIN: 4411.',
      jurisdiction: 'Delhi',
      issuingAuthority: 'DFS',
      sourceUrl: 'https://dfs.delhi.gov.in/',
      issuedAt: '2026-12-30T09:00:00Z',
      isVerifiedOfficial: true,
    });
    expect(ops.allowed).toBe(false);
    expect(ops.blocks.some((b) => b.category === 'operational_responder_info')).toBe(true);

    const tactic = validatePublicAdvisoryRecord({
      id: 'u3',
      title: 'Apartment advisory',
      summary: 'Pour water on the flames and re-enter the building for documents.',
      jurisdiction: 'Delhi',
      issuingAuthority: 'DFS',
      sourceUrl: 'https://dfs.delhi.gov.in/',
      issuedAt: '2026-12-30T09:00:00Z',
      isVerifiedOfficial: true,
    });
    expect(tactic.allowed).toBe(false);
    expect(tactic.blocks.some((b) => b.category === 'firefighting_tactic')).toBe(true);
    expect(tactic.blocks.some((b) => b.category === 'building_entry_encouragement')).toBe(true);

    const pii = validatePublicAdvisoryRecord({
      id: 'u4',
      title: 'Advisory with personal contact',
      summary: 'Caller mobile 9876543210, victim name: Test User.',
      jurisdiction: 'Delhi',
      issuingAuthority: 'DFS',
      sourceUrl: 'https://dfs.delhi.gov.in/',
      issuedAt: '2026-12-30T09:00:00Z',
      isVerifiedOfficial: true,
    });
    expect(pii.allowed).toBe(false);
    expect(pii.blocks.some((b) => b.category === 'personal_data')).toBe(true);

    const safe = validatePublicAdvisoryRecord({
      id: 'ok1',
      title: 'Avoid Market Road — Smoke Advisory',
      summary: 'Do not re-enter the building and never use the lift. Follow police cordons.',
      jurisdiction: 'Central Delhi',
      stateCode: 'DL',
      districtId: 'dl-central',
      issuingAuthority: 'Delhi Fire Service',
      sourceUrl: 'https://dfs.delhi.gov.in/',
      issuedAt: '2026-12-30T09:00:00Z',
      lastVerifiedDate: '2026-12-30',
      isVerifiedOfficial: true,
    });
    expect(safe.allowed).toBe(true);
  });

  it('audits arbitrary content safely and neutralizes formula prefixes', () => {
    const blocked = auditSafetyOfContent({
      title: 'Draft',
      text: 'Take the lift during smoke; call 9876543210',
      sourceUrl: 'http://example.com',
      isOfficialVerified: false,
    });
    expect(blocked.safeToPublish).toBe(false);
    expect(blocked.issues.length).toBeGreaterThanOrEqual(3);
    expect(blocked.redactedPreview).toContain('[REDACTED_PHONE]');
    expect(neutralizeFormulaPrefix('=CMD|calc')).toBe("'=CMD|calc");
  });
});

describe('freshness evaluation, stale alerts, and duplicate notice handling', () => {
  it('classifies fresh, aging, stale, expired, and unverified records', () => {
    expect(evaluateFreshness({ lastVerifiedDate: '2026-12-30' }, 'incident_advisory', '2026-12-30').status).toBe('fresh');
    expect(evaluateFreshness({ lastVerifiedDate: '2026-12-29' }, 'incident_advisory', '2026-12-30').status).toBe('aging');
    expect(evaluateFreshness({ lastVerifiedDate: '2026-12-27' }, 'incident_advisory', '2026-12-30').status).toBe('stale');
    expect(evaluateFreshness({ lastVerifiedDate: '2026-12-20' }, 'incident_advisory', '2026-12-30').status).toBe('expired');
    expect(
      evaluateFreshness(
        { lastVerifiedDate: '2026-12-30', expiresAt: '2026-12-29T23:59:59Z' },
        'incident_advisory',
        '2026-12-30'
      ).status
    ).toBe('expired');
    expect(evaluateFreshness({ lastVerifiedDate: '2027-01-05' }, 'incident_advisory', '2026-12-30').status).toBe('unverified');
    expect(evaluateFreshness({}, 'authority_portal', '2026-12-30').status).toBe('unverified');
  });

  it('deduplicates by noticeId and normalized fingerprint while keeping newest version', () => {
    const result = deduplicateAdvisories([
      {
        id: 'adv-1-old',
        noticeId: 'CAP-DL-01',
        title: 'Industrial Area Smoke Advisory',
        summary: 'Stay clear of outer cordon.',
        jurisdiction: 'Central Delhi',
        stateCode: 'DL',
        districtId: 'dl-central',
        issuingAuthority: 'DDMA',
        sourceUrl: 'https://ddma.delhi.gov.in/',
        issuedAt: '2026-12-30T06:00:00Z',
        updatedAt: '2026-12-30T06:00:00Z',
        lastVerifiedDate: '2026-12-30',
        isVerifiedOfficial: true,
      },
      {
        id: 'adv-1-new',
        noticeId: 'CAP-DL-01',
        title: 'Industrial Area Smoke Advisory',
        summary: 'Updated cordon remains active. Never re-enter.',
        jurisdiction: 'Central Delhi',
        stateCode: 'DL',
        districtId: 'dl-central',
        issuingAuthority: 'DDMA',
        sourceUrl: 'https://ddma.delhi.gov.in/',
        issuedAt: '2026-12-30T06:00:00Z',
        updatedAt: '2026-12-30T10:00:00Z',
        lastVerifiedDate: '2026-12-30',
        isVerifiedOfficial: true,
      },
      {
        id: 'adv-2-fp-dup',
        noticeId: 'MIRROR-99',
        title: 'industrial area smoke advisory!',
        summary: 'Mirrored copy of same notice.',
        jurisdiction: 'Central Delhi',
        stateCode: 'DL',
        districtId: 'dl-central',
        issuingAuthority: 'DDMA',
        sourceUrl: 'https://ddma.delhi.gov.in/',
        issuedAt: '2026-12-30T06:00:00Z',
        updatedAt: '2026-12-30T08:00:00Z',
        lastVerifiedDate: '2026-12-30',
        isVerifiedOfficial: true,
      },
      {
        id: 'adv-blocked',
        title: 'Unverified social post',
        summary: 'Unconfirmed rumor',
        jurisdiction: 'Central Delhi',
        sourceUrl: 'https://example.com/',
        issuedAt: '2026-12-30T09:00:00Z',
        isVerifiedOfficial: false,
      },
    ]);

    expect(result.uniqueAdvisories).toHaveLength(1);
    expect(result.uniqueAdvisories[0].id).toBe('adv-1-new');
    expect(result.duplicateCount).toBe(2);
    expect(result.blockedCount).toBe(1);
  });

  it('flags stale and expired alerts and scopes by jurisdiction', () => {
    const processed = processAdvisories(
      [
        {
          id: 'stale-dl',
          noticeId: 'DL-STALE',
          title: 'Old advisory',
          summary: 'Follow local directions.',
          jurisdiction: 'Central Delhi',
          stateCode: 'DL',
          districtId: 'dl-central',
          issuingAuthority: 'DDMA',
          sourceUrl: 'https://ddma.delhi.gov.in/',
          issuedAt: '2026-12-26T08:00:00Z',
          lastVerifiedDate: '2026-12-26',
          isVerifiedOfficial: true,
        },
        {
          id: 'other-mh',
          noticeId: 'MH-1',
          title: 'Mumbai advisory',
          summary: 'Follow municipal directions.',
          jurisdiction: 'Mumbai',
          stateCode: 'MH',
          districtId: 'mh-mumbai',
          issuingAuthority: 'MSDMA',
          sourceUrl: 'https://msdma.maharashtra.gov.in/',
          issuedAt: '2026-12-30T08:00:00Z',
          lastVerifiedDate: '2026-12-30',
          isVerifiedOfficial: true,
        },
      ],
      { stateCode: 'DL', districtId: 'dl-central', referenceDate: '2026-12-30' }
    );

    expect(processed.advisories).toHaveLength(1);
    expect(processed.advisories[0].id).toBe('stale-dl');
    expect(processed.hasStaleAlerts).toBe(true);
    expect(processed.staleAdvisories).toHaveLength(1);
  });
});

describe('jurisdiction lookup, missing district contacts, and offline card export', () => {
  it('flags missing district contacts honestly with national fallbacks', () => {
    const resolved = resolveJurisdictionDirectory({
      stateCode: 'DL',
      districtId: 'dl-central',
      referenceDate: '2026-12-30',
    });
    expect(resolved.missingDistrictContacts.anyMissing).toBe(true);
    expect(resolved.missingDistrictContacts.fallbackHelplines).toEqual(['112', '101', '108', '1077']);
    expect(resolved.stateFirePortal.clickableUrl).toBe('https://dfs.delhi.gov.in/');
    expect(resolved.hasUnavailableSources).toBe(false);
  });

  it('flags unavailable portals cleanly for MP, RJ, TS, HR, and OTHER', () => {
    expect(resolveJurisdictionDirectory({ stateCode: 'MP' }).stateReliefPortal.isUnavailable).toBe(true);
    expect(resolveJurisdictionDirectory({ stateCode: 'RJ' }).stateFirePortal.isUnavailable).toBe(true);
    expect(resolveJurisdictionDirectory({ stateCode: 'TS' }).stateReliefPortal.isUnavailable).toBe(true);
    expect(resolveJurisdictionDirectory({ stateCode: 'HR' }).stateReliefPortal.isUnavailable).toBe(true);
    expect(resolveJurisdictionDirectory({ stateCode: 'OTHER' }).unavailableSources).toHaveLength(2);
  });

  it('handles unrecognized state codes and stale reference dates', () => {
    const invalid = resolveJurisdictionDirectory({ stateCode: 'ZZ', referenceDate: '2026-12-30' });
    expect(invalid.selectionErrors.length).toBeGreaterThan(0);
    expect(invalid.selectedState.code).toBe('OTHER');

    const stale = resolveJurisdictionDirectory({ stateCode: 'DL', referenceDate: '2027-05-01' });
    expect(stale.hasStaleSources).toBe(true);
    expect(stale.staleSourceCount).toBeGreaterThan(0);
  });

  it('builds a clean multilingual offline contact card with zero PII', () => {
    const resolved = resolveJurisdictionDirectory({
      stateCode: 'DL',
      districtId: 'dl-central',
      referenceDate: '2026-12-30',
    });
    const textEn = buildOfflineContactCardText(resolved, COPY.en);
    const textHi = buildOfflineContactCardText(resolved, COPY.hi);

    expect(textEn).toContain('112');
    expect(textEn).toContain('101');
    expect(textEn).toContain('108');
    expect(textEn).toContain('1077');
    expect(textEn).toContain('https://dfs.delhi.gov.in/');
    expect(textEn).toContain('Central Delhi, Delhi (NCT)');
    expect(textEn).toContain('Catalog version: 2026-12-30');
    expect(textHi).toContain(COPY.hi.emergencyBannerTitle);
  });
});

describe('privacy-minimized opt-in storage', () => {
  it('defaults to memory-only and stores only allowlisted fields when opted in', () => {
    const storage = createMockStorage();
    expect(loadPersistedCardState(storage).mode).toBe('memory');

    savePersistedCardState(
      {
        consentToStoreLocally: true,
        stateCode: 'DL',
        districtId: 'dl-south',
        language: 'hi',
        personalNote: 'SHOULD_NOT_BE_SAVED',
      },
      storage
    );

    const saved = JSON.parse(storage.getItem(STORAGE_KEY));
    expect(saved.schemaVersion).toBe(SCHEMA_VERSION);
    expect(saved.stateCode).toBe('DL');
    expect(saved.districtId).toBe('dl-south');
    expect(saved.language).toBe('hi');
    expect(saved.personalNote).toBeUndefined();

    expect(loadPersistedCardState(storage).mode).toBe('localStorage');
    clearPersistedCardState(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers safely from corrupted JSON, outdated schema, and throwing storage', () => {
    const corrupted = createMockStorage({ [STORAGE_KEY]: '{not-json' });
    const res1 = loadPersistedCardState(corrupted);
    expect(res1.mode).toBe('memory');
    expect(corrupted.getItem(STORAGE_KEY)).toBeNull();

    const outdated = createMockStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, consentToStoreLocally: true }),
    });
    const res2 = loadPersistedCardState(outdated);
    expect(res2.mode).toBe('memory');
    expect(outdated.getItem(STORAGE_KEY)).toBeNull();

    const broken = {
      getItem: () => {
        throw new Error('Blocked');
      },
      setItem: () => {
        throw new Error('Quota');
      },
      removeItem: () => {
        throw new Error('Blocked');
      },
    };
    expect(loadPersistedCardState(broken).mode).toBe('memory');
    expect(savePersistedCardState({ consentToStoreLocally: true }, broken).saved).toBe(false);
  });
});
