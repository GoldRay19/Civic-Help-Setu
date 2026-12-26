import { describe, expect, it } from 'vitest';
import {
  CAMP_STATUS,
  DISTRICT_BOUNDARY_CHANGES,
  ENQUIRY_CHECKLIST_ITEMS,
  FACILITY_RECORDS,
  LINK_HEALTH_STATUS,
  LISTING_TYPES,
  MEDIATION_CAMPS,
} from './data.js';
import {
  buildAppointmentSheetText,
  buildPrintableContactCardText,
  diffDaysUtc,
  diffRosterVersions,
  evaluateFreshness,
  evaluateLinkHealth,
  evaluateRosterStatus,
  filterFacilities,
  filterMediationCamps,
  hasCampChange,
  loadDirectorySnapshot,
  parseDirectoryRecords,
  parseIsoDate,
  resolveDistrictBoundary,
  safeHttpUrl,
  scanSensitiveInput,
  validateDirectoryRecord,
} from './engine.js';

describe('dlsaDirectory engine unit tests (#6238)', () => {
  it('parses valid ISO dates and rejects impossible calendar dates', () => {
    expect(parseIsoDate('2026-12-26')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
    expect(diffDaysUtc('2026-09-27', '2026-12-26')).toBe(90);
  });

  it('validates safe http(s) URLs and rejects unsafe schemes or credentials', () => {
    expect(safeHttpUrl('https://nalsa.gov.in/')).toBe('https://nalsa.gov.in/');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,hi')).toBeNull();
    expect(safeHttpUrl('https://user:pass@nalsa.gov.in/')).toBeNull();
    expect(safeHttpUrl('not-a-url')).toBeNull();
  });

  it('enforces schema provenance and rejects private advertising from official records', () => {
    const valid = validateDirectoryRecord(FACILITY_RECORDS[0]);
    expect(valid.valid).toBe(true);

    const adRecord = {
      ...FACILITY_RECORDS[0],
      id: 'bad-ad',
      listingType: LISTING_TYPES.PRIVATE_ADVERTISING,
    };
    const invalid = validateDirectoryRecord(adRecord);
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.join(' ')).toContain('private advertising');

    const missingProvenance = { id: 'x', name: 'Test' };
    const parsed = parseDirectoryRecords([FACILITY_RECORDS[0], adRecord, missingProvenance]);
    expect(parsed.records).toHaveLength(1);
    expect(parsed.rejected).toHaveLength(2);
  });

  it('handles freshness date boundaries accurately (90d vs 91d, future, expired, missing, invalid)', () => {
    // Exactly 90 days old -> still current
    expect(
      evaluateFreshness(
        { effectiveDate: '2026-01-01', lastVerifiedDate: '2026-09-27' },
        '2026-12-26',
        90,
      ).state,
    ).toBe('current');

    // 91 days old -> stale
    expect(
      evaluateFreshness(
        { effectiveDate: '2026-01-01', lastVerifiedDate: '2026-09-26' },
        '2026-12-26',
        90,
      ).state,
    ).toBe('stale');

    // Effective tomorrow -> future_effective
    expect(
      evaluateFreshness(
        { effectiveDate: '2026-12-27', lastVerifiedDate: '2026-12-20' },
        '2026-12-26',
        90,
      ).state,
    ).toBe('future_effective');

    // Expired yesterday
    expect(
      evaluateFreshness(
        { effectiveDate: '2025-01-01', effectiveTo: '2026-12-25', lastVerifiedDate: '2026-12-20' },
        '2026-12-26',
        90,
      ).state,
    ).toBe('expired');

    // Effective today (last valid day) -> current
    expect(
      evaluateFreshness(
        { effectiveDate: '2025-01-01', effectiveTo: '2026-12-26', lastVerifiedDate: '2026-12-20' },
        '2026-12-26',
        90,
      ).state,
    ).toBe('current');

    // Missing & invalid dates
    expect(evaluateFreshness({ effectiveDate: null, lastVerifiedDate: '2026-12-20' }, '2026-12-26').state).toBe(
      'missing_date',
    );
    expect(evaluateFreshness({ effectiveDate: '2026-02-30', lastVerifiedDate: '2026-12-20' }, '2026-12-26').state).toBe(
      'invalid_date',
    );
    expect(evaluateFreshness({ effectiveDate: '2026-01-01', lastVerifiedDate: '2026-12-20' }, 'bad').state).toBe(
      'invalid_reference',
    );
  });

  it('evaluates official link health flags accurately', () => {
    expect(evaluateLinkHealth({ status: LINK_HEALTH_STATUS.HEALTHY }).flagged).toBe(false);
    expect(evaluateLinkHealth({ status: LINK_HEALTH_STATUS.BROKEN, httpStatus: 404 }).flagged).toBe(true);
    expect(evaluateLinkHealth({ status: LINK_HEALTH_STATUS.REDIRECTED, httpStatus: 301 }).flagged).toBe(true);
    expect(evaluateLinkHealth({ status: LINK_HEALTH_STATUS.TIMEOUT }).flagged).toBe(true);
    expect(evaluateLinkHealth(undefined).status).toBe(LINK_HEALTH_STATUS.UNCHECKED);
  });

  it('resolves district boundary changes before and after effective date', () => {
    // After 2014-08-01 Thane -> Palghar split
    const afterSplit = resolveDistrictBoundary('MH', 'Thane', DISTRICT_BOUNDARY_CHANGES, '2026-12-26');
    expect(afterSplit.matched).toBe(true);
    expect(afterSplit.isEffective).toBe(true);
    expect(afterSplit.resolvedDistrict).toBe('Palghar');

    // One day before split
    const beforeSplit = resolveDistrictBoundary('MH', 'Thane', DISTRICT_BOUNDARY_CHANGES, '2014-07-31');
    expect(beforeSplit.matched).toBe(true);
    expect(beforeSplit.isEffective).toBe(false);
    expect(beforeSplit.resolvedDistrict).toBe('Thane');

    // On exact effective date
    const onSplit = resolveDistrictBoundary('MH', 'Thane', DISTRICT_BOUNDARY_CHANGES, '2014-08-01');
    expect(onSplit.isEffective).toBe(true);
    expect(onSplit.resolvedDistrict).toBe('Palghar');

    // Historical name alias Bangalore -> Bengaluru Urban
    const kaAlias = resolveDistrictBoundary('KA', 'Bangalore', DISTRICT_BOUNDARY_CHANGES, '2026-12-26');
    expect(kaAlias.matched).toBe(true);
    expect(kaAlias.resolvedDistrict).toBe('Bengaluru Urban');

    // Unknown district
    const none = resolveDistrictBoundary('MH', 'NonexistentDistrict', DISTRICT_BOUNDARY_CHANGES, '2026-12-26');
    expect(none.matched).toBe(false);
  });

  it('filters facilities cleanly by jurisdiction, boundary alias, language, accessibility, outdated, and flagged links', () => {
    const pune = filterFacilities(FACILITY_RECORDS, { stateCode: 'MH', districtQuery: 'Pune' }, DISTRICT_BOUNDARY_CHANGES);
    expect(pune.facilities.some((f) => f.id === 'fac-mh-pune-dlsa')).toBe(true);

    // Boundary query "Thane" resolves to Palghar DLSA
    const thaneLookup = filterFacilities(
      FACILITY_RECORDS,
      { stateCode: 'MH', districtQuery: 'Thane' },
      DISTRICT_BOUNDARY_CHANGES,
    );
    expect(thaneLookup.boundaryResolution).not.toBeNull();
    expect(thaneLookup.facilities.some((f) => f.id === 'fac-mh-palghar-dlsa')).toBe(true);

    // Flagged links filter includes Lucknow (404), Chennai (301), Kolkata (timeout)
    const flagged = filterFacilities(FACILITY_RECORDS, { flaggedLinksOnly: true }, DISTRICT_BOUNDARY_CHANGES);
    const flaggedIds = flagged.facilities.map((f) => f.id);
    expect(flaggedIds).toContain('fac-up-lucknow-dlsa');
    expect(flaggedIds).toContain('fac-tn-chennai-dlsa');
    expect(flaggedIds).toContain('fac-wb-kolkata-slsa');
    expect(flaggedIds).not.toContain('fac-mh-pune-dlsa');

    // Outdated only catches Palghar & Lucknow
    const outdated = filterFacilities(FACILITY_RECORDS, { outdatedOnly: true }, DISTRICT_BOUNDARY_CHANGES);
    expect(outdated.facilities.map((f) => f.id)).toContain('fac-mh-palghar-dlsa');
    expect(outdated.facilities.map((f) => f.id)).toContain('fac-up-lucknow-dlsa');

    // Hard exclusion of private advertising even when injected
    const withAd = [
      ...FACILITY_RECORDS,
      { ...FACILITY_RECORDS[0], id: 'injected-ad', listingType: LISTING_TYPES.PRIVATE_ADVERTISING },
    ];
    const clean = filterFacilities(withAd, {}, DISTRICT_BOUNDARY_CHANGES);
    expect(clean.facilities.some((f) => f.id === 'injected-ad')).toBe(false);

    // Language & accessibility filter
    const videoAccessible = filterFacilities(
      FACILITY_RECORDS,
      { language: 'Kannada', accessibilityFeature: 'video_conference_desk' },
      DISTRICT_BOUNDARY_CHANGES,
    );
    expect(videoAccessible.facilities.map((f) => f.id)).toEqual(['fac-ka-bengaluru-dlsa']);
  });

  it('computes revised panel appointment version diffs and expired roster status', () => {
    const pune = FACILITY_RECORDS.find((f) => f.id === 'fac-mh-pune-dlsa');
    const diff = diffRosterVersions(pune.rosterVersions[0], pune.rosterVersions[1]);
    expect(diff.fromVersion).toBe('v1.0');
    expect(diff.toVersion).toBe('v2.0');
    expect(diff.totalPrevious).toBe(38);
    expect(diff.totalNext).toBe(51);
    expect(diff.totalDelta).toBe(13);
    expect(diff.changes.find((c) => c.category === 'criminal_ladc').delta).toBe(3);
    expect(diff.changes.find((c) => c.category === 'juvenile_child_rights').changeType).toBe('added');

    const lucknow = FACILITY_RECORDS.find((f) => f.id === 'fac-up-lucknow-dlsa');
    const rosterStatus = evaluateRosterStatus(lucknow, '2026-12-26');
    expect(rosterStatus.state).toBe('expired');
    expect(rosterStatus.isOutdated).toBe(true);
  });

  it('detects mediation camp date/venue changes and filters accurately', () => {
    const changed = filterMediationCamps(MEDIATION_CAMPS, { changedOnly: true });
    expect(changed.length).toBeGreaterThanOrEqual(3);
    expect(changed.every((c) => hasCampChange(c))).toBe(true);

    const scheduledOnly = filterMediationCamps(MEDIATION_CAMPS, { status: CAMP_STATUS.SCHEDULED });
    expect(scheduledOnly.map((c) => c.id)).toEqual(['camp-dl-samadhan-01']);
  });

  it('detects sensitive personal patterns without false positives on normal queries', () => {
    expect(scanSensitiveInput('Pune mediation').hasSensitiveData).toBe(false);
    expect(scanSensitiveInput('1234 5678 9012').hasSensitiveData).toBe(true);
    expect(scanSensitiveInput('ABCDE1234F').hasSensitiveData).toBe(true);
    expect(scanSensitiveInput('9876543210').hasSensitiveData).toBe(true);
    expect(scanSensitiveInput('user@example.com').hasSensitiveData).toBe(true);
    expect(scanSensitiveInput('my otp is 1234').hasSensitiveData).toBe(true);
  });

  it('builds non-sensitive printable contact cards and appointment preparation sheets', () => {
    const pune = FACILITY_RECORDS.find((f) => f.id === 'fac-mh-pune-dlsa');
    const card = buildPrintableContactCardText(pune, '2026-12-26');
    expect(card).toContain('District Legal Services Authority (DLSA), Pune');
    expect(card).toContain('https://pune.dcourts.gov.in/');
    expect(card).toContain('Last Verified: 2026-12-18');
    expect(card).toContain('Not published');

    const sheet = buildAppointmentSheetText(pune, ENQUIRY_CHECKLIST_ITEMS, ['chk-jurisdiction'], 'mediation', '2026-12-26');
    expect(sheet).toContain('[x] Confirm the correct district');
    expect(sheet).toContain('Re-verify the latest camp date and venue notice');
    expect(sheet).toContain('Leave this sheet free of Aadhaar');
  });

  it('maps async source retrieval outcomes into ready, stale, empty, error, and unavailable states', async () => {
    const ready = await loadDirectorySnapshot(async () => ({
      facilities: [FACILITY_RECORDS[0]],
    }), { referenceDate: '2026-12-26' });
    expect(ready.status).toBe('ready');

    const stale = await loadDirectorySnapshot(async () => ({
      facilities: [FACILITY_RECORDS.find((f) => f.id === 'fac-up-lucknow-dlsa')],
    }), { referenceDate: '2026-12-26' });
    expect(stale.status).toBe('stale');

    const empty = await loadDirectorySnapshot(async () => ({ facilities: [] }));
    expect(empty.status).toBe('empty');

    const unavailable = await loadDirectorySnapshot(async () => ({ unavailable: true }), {
      fallbackFacilities: [FACILITY_RECORDS[0]],
    });
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.facilities).toHaveLength(1);

    const errored = await loadDirectorySnapshot(async () => {
      throw new Error('Network 503');
    }, { fallbackFacilities: [FACILITY_RECORDS[0]] });
    expect(errored.status).toBe('error');
    expect(errored.message).toContain('Network 503');
    expect(errored.facilities).toHaveLength(1);
  });
});
