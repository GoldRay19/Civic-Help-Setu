import { describe, it, expect } from 'vitest';
import {
  AUTHORITIES,
  DEMO_SCENARIO_RECORDS,
  DISTRICTS,
  OFFICIAL_RECORDS,
  REFERENCE_DATE,
  SOURCES,
  VACCINATION_PROGRAMMES,
} from './catalog.js';
import { validateDataset } from './schema.js';
import {
  buildOfflineContactSnapshot,
  clearOfflineSnapshot,
  detectJurisdictionOverlaps,
  escapeCsvCell,
  filterRecords,
  formatOfflineContactsCsv,
  formatOfflineContactsText,
  getDisplayAvailability,
  isClosedRecord,
  loadOfflineSnapshot,
  matchDistrictJurisdiction,
  resolveRedirectAlternatives,
  saveOfflineSnapshot,
  separateCareTracks,
} from './engine.js';
import { searchGlossary, t } from './i18n.js';

const sourcesById = new Map(SOURCES.map((s) => [s.id, s]));
const authoritiesById = new Map(AUTHORITIES.map((a) => [a.id, a]));
const districtsById = new Map(DISTRICTS.map((d) => [d.id, d]));

describe('veterinaryAccessDiseaseDirectory schema & engine (#7817)', () => {
  it('validates all official sources, records, demo records, and vaccination programmes', () => {
    const result = validateDataset({
      sources: SOURCES,
      districts: DISTRICTS,
      authorities: AUTHORITIES,
      records: [...OFFICIAL_RECORDS, ...DEMO_SCENARIO_RECORDS],
      vaccinations: VACCINATION_PROGRAMMES,
    });
    expect(result.valid).toBe(true);
    expect(result.sourceErrors).toEqual([]);
    expect(result.recordErrors).toEqual([]);
    expect(result.vaccinationErrors).toEqual([]);
  });

  it('shows service availability ONLY when officially confirmed, reachable, open, and current', () => {
    const tisHazari = OFFICIAL_RECORDS.find((r) => r.id === 'rec-delhi-tis-hazari');
    const ghitorni = OFFICIAL_RECORDS.find((r) => r.id === 'rec-delhi-ghitorni');
    const kollam2020 = OFFICIAL_RECORDS.find((r) => r.id === 'rec-kerala-kollam-roster-2020');
    const mvu1962 = OFFICIAL_RECORDS.find((r) => r.id === 'rec-kerala-mvu-1962');
    const broadcaster = OFFICIAL_RECORDS.find((r) => r.id === 'rec-kollam-akashvani-report');
    const archive = OFFICIAL_RECORDS.find((r) => r.id === 'rec-kerala-pib-archive-2021');

    const confirmed = getDisplayAvailability(tisHazari, sourcesById, REFERENCE_DATE);
    expect(confirmed.isConfirmed).toBe(true);
    expect(confirmed.state).toBe('officially_confirmed');
    expect(confirmed.displayHours).toContain('24 hours');

    // Stale date suppresses even an officially confirmed record
    const staleConfirmed = getDisplayAvailability(tisHazari, sourcesById, '2027-06-01');
    expect(staleConfirmed.isConfirmed).toBe(false);
    expect(staleConfirmed.state).toBe('stale');
    expect(staleConfirmed.displayHours).toBeNull();

    // Future date skew suppresses confirmation
    const futureConfirmed = getDisplayAvailability(tisHazari, sourcesById, '2026-12-01');
    expect(futureConfirmed.isConfirmed).toBe(false);
    expect(futureConfirmed.displayHours).toBeNull();

    // Unconfirmed directory listing suppresses hours
    expect(getDisplayAvailability(ghitorni, sourcesById, REFERENCE_DATE).isConfirmed).toBe(false);
    expect(getDisplayAvailability(ghitorni, sourcesById, REFERENCE_DATE).displayHours).toBeNull();

    // Unreachable + stale roster suppresses hours
    const rosterStatus = getDisplayAvailability(kollam2020, sourcesById, REFERENCE_DATE);
    expect(rosterStatus.isConfirmed).toBe(false);
    expect(rosterStatus.state).toBe('unavailable');

    // Unreachable MVU 1962 suppresses dispatch hours
    expect(getDisplayAvailability(mvu1962, sourcesById, REFERENCE_DATE).isConfirmed).toBe(false);

    // Broadcaster report and archived releases are never confirmed live availability
    expect(getDisplayAvailability(broadcaster, sourcesById, REFERENCE_DATE).state).toBe('broadcaster');
    expect(getDisplayAvailability(archive, sourcesById, REFERENCE_DATE).state).toBe('archived');

    // Non-HTTPS source or missing source suppresses confirmation
    const badSourceMap = new Map([
      ['src-insecure', { id: 'src-insecure', url: 'http://example.gov.in', layer: 'official_public' }],
    ]);
    const tampered = { ...tisHazari, sourceIds: ['src-insecure'] };
    expect(getDisplayAvailability(tampered, badSourceMap, REFERENCE_DATE).isConfirmed).toBe(false);
  });

  it('handles temporarily and permanently closed facilities by suppressing availability and redirecting', () => {
    const tempClosed = DEMO_SCENARIO_RECORDS.find((r) => r.id === 'demo-temp-closed-dispensary');
    const permClosed = DEMO_SCENARIO_RECORDS.find((r) => r.id === 'demo-perm-closed-clinic');

    expect(isClosedRecord(tempClosed)).toBe(true);
    expect(isClosedRecord(permClosed)).toBe(true);

    const tempAvail = getDisplayAvailability(tempClosed, sourcesById, REFERENCE_DATE);
    expect(tempAvail.isConfirmed).toBe(false);
    expect(tempAvail.state).toBe('temporarily_closed');
    expect(tempAvail.displayHours).toBeNull();

    const permAvail = getDisplayAvailability(permClosed, sourcesById, REFERENCE_DATE);
    expect(permAvail.isConfirmed).toBe(false);
    expect(permAvail.state).toBe('permanently_closed');
    expect(permAvail.displayHours).toBeNull();

    // Even an official_reference facility marked closed MUST override confirmed/fresh/reachable
    const officialTempClosed = {
      ...OFFICIAL_RECORDS.find((r) => r.id === 'rec-delhi-tis-hazari'),
      operationalStatus: 'temporarily_closed',
      closureReason: 'Scheduled maintenance closure.',
    };
    const closedOverride = getDisplayAvailability(officialTempClosed, sourcesById, REFERENCE_DATE);
    expect(closedOverride.isConfirmed).toBe(false);
    expect(closedOverride.state).toBe('temporarily_closed');
    expect(closedOverride.displayHours).toBeNull();
    expect(closedOverride.reason).toBe('Scheduled maintenance closure.');

    // Redirect resolution picks explicit open alternative and ignores closed/demo items
    const redirects = resolveRedirectAlternatives(
      tempClosed,
      [...OFFICIAL_RECORDS, ...DEMO_SCENARIO_RECORDS],
      sourcesById,
      REFERENCE_DATE,
    );
    expect(redirects.length).toBeGreaterThan(0);
    expect(redirects[0].record.id).toBe('rec-delhi-tis-hazari');
    expect(redirects[0].availability.isConfirmed).toBe(true);

    // Fallback redirect when redirectRecordIds is empty
    const noExplicit = { ...officialTempClosed, id: 'rec-closed-no-redirect', redirectRecordIds: [] };
    const fallbackRedirects = resolveRedirectAlternatives(
      noExplicit,
      [...OFFICIAL_RECORDS, noExplicit],
      sourcesById,
      REFERENCE_DATE,
    );
    expect(fallbackRedirects.some((r) => r.record.id === 'rec-delhi-tis-hazari')).toBe(true);
    expect(fallbackRedirects.every((r) => !isClosedRecord(r.record))).toBe(true);

    // Filtering by availabilityFilter: 'closed' returns only closed facilities when demo enabled
    const closedOnly = filterRecords(
      [...OFFICIAL_RECORDS, ...DEMO_SCENARIO_RECORDS],
      { availabilityFilter: 'closed', includeDemo: true },
      sourcesById,
      districtsById,
      REFERENCE_DATE,
    );
    expect(closedOnly.map((i) => i.record.id).sort()).toEqual([
      'demo-perm-closed-clinic',
      'demo-temp-closed-dispensary',
    ]);
  });

  it('resolves district filters and overlapping jurisdictions accurately', () => {
    const pibMulti = OFFICIAL_RECORDS.find((r) => r.id === 'rec-kerala-pib-archive-2021');
    const keralaMvu = OFFICIAL_RECORDS.find((r) => r.id === 'rec-kerala-mvu-1962');
    const kollamRoster = OFFICIAL_RECORDS.find((r) => r.id === 'rec-kerala-kollam-roster-2020');

    expect(matchDistrictJurisdiction(kollamRoster, 'kollam', 'kerala', true)).toEqual({
      matched: true,
      matchTier: 'direct_district',
    });
    expect(matchDistrictJurisdiction(pibMulti, 'kottayam', 'kerala', true)).toEqual({
      matched: true,
      matchTier: 'overlapping_multi_district',
    });
    expect(matchDistrictJurisdiction(pibMulti, 'alappuzha', 'kerala', true)).toEqual({
      matched: true,
      matchTier: 'overlapping_multi_district',
    });
    expect(matchDistrictJurisdiction(keralaMvu, 'kollam', 'kerala', true)).toEqual({
      matched: true,
      matchTier: 'state_wide',
    });
    // When includeBroader = false, state-wide & national records are excluded
    expect(matchDistrictJurisdiction(keralaMvu, 'kollam', 'kerala', false).matched).toBe(false);
    // State-wide Kerala record must NOT match a Delhi district
    expect(matchDistrictJurisdiction(keralaMvu, 'tis-hazari', 'delhi', true).matched).toBe(false);

    // Real catalog overlap detection on Kollam (broadcaster + Kerala AHD + DAHD)
    const kollamOverlaps = detectJurisdictionOverlaps(
      OFFICIAL_RECORDS,
      'kollam',
      authoritiesById,
      districtsById,
    );
    expect(kollamOverlaps).toHaveLength(1);
    expect(kollamOverlaps[0].hasBroadcasterOverlap).toBe(true);
    expect(kollamOverlaps[0].authorityIds.length).toBeGreaterThanOrEqual(3);
    expect(kollamOverlaps[0].precedenceNote).toContain('broadcaster reports are awareness only');

    // Surguja overlap highlights District Administration order precedence
    const surgujaOverlaps = detectJurisdictionOverlaps(
      OFFICIAL_RECORDS,
      'surguja',
      authoritiesById,
      districtsById,
    );
    expect(surgujaOverlaps).toHaveLength(1);
    expect(surgujaOverlaps[0].precedenceNote).toContain('District Administration containment orders');

    // Kottayam detects multi-district PIB record overlap
    const kottayamOverlaps = detectJurisdictionOverlaps(
      OFFICIAL_RECORDS,
      'kottayam',
      authoritiesById,
      districtsById,
    );
    expect(kottayamOverlaps).toHaveLength(1);
    expect(kottayamOverlaps[0].hasMultiDistrict).toBe(true);
    expect(kottayamOverlaps[0].multiDistrictRecordIds).toContain('rec-kerala-pib-archive-2021');
  });

  it('separates emergency disease reporting from routine appointment records', () => {
    const { emergency, routine } = separateCareTracks(OFFICIAL_RECORDS);
    expect(emergency.some((r) => r.id === 'rec-surguja-ai-channel')).toBe(true);
    expect(emergency.some((r) => r.id === 'rec-delhi-ghitorni')).toBe(false);
    expect(routine.some((r) => r.id === 'rec-delhi-ghitorni')).toBe(true);
    expect(routine.some((r) => r.id === 'rec-surguja-ai-channel')).toBe(false);
    // Shared 24x7/MVU records are clearly accessible in both
    expect(emergency.some((r) => r.id === 'rec-kerala-mvu-1962')).toBe(true);
    expect(routine.some((r) => r.id === 'rec-kerala-mvu-1962')).toBe(true);
  });

  it('supports multilingual terminology translation, glossary search, and safe offline exports', () => {
    expect(t('hi', 'tabEmergency')).toContain('आपातकालीन');
    expect(t('mr', 'statusConfirmed')).toContain('पुष्ट');
    expect(t('ta', 'tabRoutine')).toContain('தடுப்பூசி');
    expect(t('ml', 'overlapTitle')).toContain('അധികാരപരിധി');
    expect(t('en', 'nonexistent_key')).toBe('nonexistent_key');

    expect(searchGlossary('बर्ड फ्लू').some((g) => g.id === 'term-avian-flu')).toBe(true);
    expect(searchGlossary('പക്ഷിപ്പനി').some((g) => g.id === 'term-avian-flu')).toBe(true);
    expect(searchGlossary('கோமாரி').some((g) => g.id === 'term-fmd')).toBe(true);

    // CSV formula neutralization
    expect(escapeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    expect(escapeCsvCell('+1962')).toBe('"\'+1962"');

    const snapshot = buildOfflineContactSnapshot(
      [...OFFICIAL_RECORDS, ...DEMO_SCENARIO_RECORDS],
      sourcesById,
      REFERENCE_DATE,
    );
    expect(snapshot.officialHelpline).toBe('1962');
    // Demo & closed entries excluded from offline official contact sheet
    expect(snapshot.entries.some((e) => e.id.startsWith('demo-'))).toBe(false);
    const txt = formatOfflineContactsText(snapshot);
    expect(txt).toContain('1962');
    expect(txt).toContain('https://www.dahd.gov.in/schemes-programmes/lhdcp');
    const csv = formatOfflineContactsCsv(snapshot);
    expect(csv).toContain('"Code","Name"');

    // Mock storage save/load/clear & error tolerance
    const store = new Map();
    const memStorage = {
      setItem: (k, v) => store.set(k, v),
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      removeItem: (k) => store.delete(k),
    };
    expect(saveOfflineSnapshot(memStorage, snapshot)).toBe(true);
    expect(loadOfflineSnapshot(memStorage)?.entries.length).toBe(snapshot.entries.length);
    expect(clearOfflineSnapshot(memStorage)).toBe(true);
    expect(loadOfflineSnapshot(memStorage)).toBeNull();
    expect(saveOfflineSnapshot(null, snapshot)).toBe(false);
  });
});
