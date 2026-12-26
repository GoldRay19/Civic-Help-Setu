import { describe, it, expect } from 'vitest';
import {
  FACILITY_NOTICES,
  OFFICIAL_SOURCES,
  WATERWAY_TERMINALS,
} from '../data/inlandWaterwayData.js';
import {
  SYNTHETIC_AMENDED_NOTICE_CHAIN,
  SYNTHETIC_CONFLICTING_TERMINAL,
  SYNTHETIC_PII_PAYLOAD,
  SYNTHETIC_RESTRICTED_TEXT_PAYLOAD,
  SYNTHETIC_TERMINAL_MULTI_AGENCY,
} from '../data/__fixtures__/inlandWaterwayFixtures.js';
import {
  buildEnquiryExportMarkdown,
  buildNoticeTimeline,
  buildPrintableTerminalSummary,
  computeFreshnessStatus,
  createWaterwayGovernanceEngine,
  detectRestrictedNavigationDetails,
  detectTerminalConflicts,
  evaluateSeasonalSchedule,
  filterAndSearchTerminals,
  getVerifiedCargoFacilities,
  hasForbiddenWaterwayPII,
  indexTerminals,
  isOfficialWaterwayUrl,
  migrateInlandWaterwayState,
  parseIsoDate,
  projectPublicNotices,
  projectPublicSources,
  projectPublicTerminals,
  rollbackInlandWaterwayState,
  validateServiceEnquiry,
} from './inlandWaterwayService.js';

describe('inlandWaterwayService', () => {
  it('validates ISO dates and rejects impossible calendar dates', () => {
    expect(parseIsoDate('2026-12-26')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('validates official waterway domains strictly over HTTPS', () => {
    expect(isOfficialWaterwayUrl('https://iwai.nic.in/')).toBe(true);
    expect(isOfficialWaterwayUrl('https://iwtdirectorate.assam.gov.in/')).toBe(true);
    expect(isOfficialWaterwayUrl('http://iwai.nic.in/')).toBe(false);
    expect(isOfficialWaterwayUrl('https://evil.example.com/iwai.nic.in')).toBe(false);
    expect(isOfficialWaterwayUrl('javascript:alert(1)')).toBe(false);
  });

  it('evaluates staleness boundaries accurately', () => {
    const fresh = computeFreshnessStatus(
      { lastVerifiedDate: '2026-10-27', reviewIntervalDays: 60 },
      '2026-12-26'
    );
    expect(fresh.status).toBe('current');
    expect(fresh.isStale).toBe(false);

    const boundaryStale = computeFreshnessStatus(
      { lastVerifiedDate: '2026-10-26', reviewIntervalDays: 60 },
      '2026-12-26'
    );
    expect(boundaryStale.status).toBe('stale');
    expect(boundaryStale.isStale).toBe(true);

    const missing = computeFreshnessStatus({ lastVerifiedDate: '' }, '2026-12-26');
    expect(missing.status).toBe('unverified');
    expect(missing.isStale).toBe(true);
  });

  it('evaluates seasonal service schedule boundaries (monsoon vs dry-lean)', () => {
    const monsoonWindow = SYNTHETIC_TERMINAL_MULTI_AGENCY.publishedSchedule.seasonalSchedules[0];
    expect(evaluateSeasonalSchedule(monsoonWindow, '2026-06-14').status).toBe('upcoming');
    expect(evaluateSeasonalSchedule(monsoonWindow, '2026-06-15').status).toBe('active');
    expect(evaluateSeasonalSchedule(monsoonWindow, '2026-10-15').status).toBe('active');
    expect(evaluateSeasonalSchedule(monsoonWindow, '2026-10-16').status).toBe('ended');

    const invalid = { effectiveFrom: '2026-12-31', effectiveTo: '2026-01-01' };
    expect(evaluateSeasonalSchedule(invalid, '2026-06-01').status).toBe('invalid_range');
  });

  it('blocks restricted navigation/security details and forbidden PII', () => {
    const restricted = detectRestrictedNavigationDetails(SYNTHETIC_RESTRICTED_TEXT_PAYLOAD);
    expect(restricted.restricted).toBe(true);
    expect(restricted.matches.length).toBeGreaterThanOrEqual(2);

    const pii = hasForbiddenWaterwayPII(SYNTHETIC_PII_PAYLOAD);
    expect(pii.hasPII).toBe(true);
    expect(pii.reasons).toEqual(expect.arrayContaining(['aadhaar', 'pan', 'phone', 'email']));
  });

  it('withholds unverified cargo categories and separates passenger from cargo', () => {
    const unverified = getVerifiedCargoFacilities({
      cargoFacilities: { officiallyListed: false, cargoCategories: ['bulk_dry'] },
    });
    expect(unverified.listed).toBe(false);
    expect(unverified.cargoCategories).toEqual([]);

    const projected = projectPublicTerminals(WATERWAY_TERMINALS, OFFICIAL_SOURCES, {
      referenceDate: '2026-12-26',
    });
    const passengerOnly = projected.find((t) => t.id === 'trm-nw3-kochi-jetty');
    expect(passengerOnly.passengerServices?.available).toBe(true);
    expect(passengerOnly.cargoFacilities.listed).toBe(false);

    const cargoUnverified = projected.find((t) => t.id === 'trm-nw1-sahibganj-cargo');
    expect(cargoUnverified.cargoFacilities.listed).toBe(false);
    expect(cargoUnverified.freshness.isStale).toBe(true);
  });

  it('indexes and filters terminals by waterway, district, authority, jurisdiction, mode, season and multi-agency', () => {
    const projected = projectPublicTerminals(
      [...WATERWAY_TERMINALS, SYNTHETIC_TERMINAL_MULTI_AGENCY],
      OFFICIAL_SOURCES,
      { referenceDate: '2026-12-26' }
    );
    const idx = indexTerminals(projected);
    expect(idx.byWaterway['NW-2 (Brahmaputra)']).toContain('trm-nw2-pandu-terminal');
    expect(idx.byAuthority['Directorate of IWT, Government of Assam']).toContain('trm-nw2-pandu-terminal');

    const multi = filterAndSearchTerminals(projected, { multiAgencyOnly: true });
    expect(multi.items.every((t) => t.isMultiAgency)).toBe(true);

    const kerala = filterAndSearchTerminals(projected, { jurisdiction: 'Kerala', serviceMode: 'passenger' });
    expect(kerala.items.map((t) => t.id)).toEqual(['trm-nw3-kochi-jetty']);

    const roro = filterAndSearchTerminals(projected, { cargoCategory: 'roro_vehicles' });
    expect(roro.items.map((t) => t.id)).toEqual(['trm-nw2-pandu-terminal']);

    const monsoon = filterAndSearchTerminals(projected, { season: 'monsoon', waterway: 'NW-1' });
    expect(monsoon.items.length).toBeGreaterThanOrEqual(2);
  });

  it('detects conflicts and builds notice amendment/supersession timelines', () => {
    const conflicts = detectTerminalConflicts([SYNTHETIC_CONFLICTING_TERMINAL], []);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].kind).toBe('editorial_flag');

    const projectedNotices = projectPublicNotices(SYNTHETIC_AMENDED_NOTICE_CHAIN, {
      referenceDate: '2026-12-26',
    });
    expect(projectedNotices.find((n) => n.id === 'ntc-syn-v1').status).toBe('superseded');
    expect(projectedNotices.find((n) => n.id === 'ntc-syn-v2').supersedesNoticeId).toBe('ntc-syn-v1');

    const timeline = buildNoticeTimeline(projectedNotices);
    expect(timeline.length).toBe(4);
    expect(timeline[0].date).toBe('2026-12-10');
    expect(timeline[0].action).toBe('amended');
  });

  it('validates structured service enquiries and builds printable/markdown summaries', () => {
    const bad = validateServiceEnquiry({
      terminalId: 'trm-nw1-varanasi-mmt',
      enquiryType: 'tariff_clarification',
      serviceCategory: 'cargo',
      questionSummary: 'Call me at 9876543210 about naval exclusion zone.',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.pii).toBeTruthy();
    expect(bad.errors.restricted).toBeTruthy();

    const ok = validateServiceEnquiry({
      terminalId: 'trm-nw1-varanasi-mmt',
      enquiryType: 'tariff_clarification',
      serviceCategory: 'cargo',
      cargoCategory: 'containerized',
      preferredDate: '2027-01-10',
      questionSummary: 'Requesting confirmation of official tariff circular effective date for containerized cargo.',
    });
    expect(ok.valid).toBe(true);

    const projected = projectPublicTerminals(WATERWAY_TERMINALS, OFFICIAL_SOURCES);
    const term = projected.find((t) => t.id === 'trm-nw1-varanasi-mmt');
    const md = buildEnquiryExportMarkdown(ok.sanitized, term);
    expect(md).toContain('Non-submission notice');
    expect(md).toContain('Varanasi Multi-Modal Terminal');

    const printable = buildPrintableTerminalSummary(term, projectPublicNotices(FACILITY_NOTICES));
    expect(printable).toContain('Schedule Conflict Flag: YES');
    expect(printable).toContain('Restricted navigation and security details are excluded');
  });

  it('migrates and rolls back workspace schema without losing draft text', () => {
    const v0 = {
      schemaVersion: 'chs-inland-waterway/v0',
      consentGranted: true,
      draft: {
        terminalId: 'trm-nw2-pandu-terminal',
        enquiryType: 'notice_confirmation',
        serviceCategory: 'passenger',
        questionSummary: 'Confirm winter fog timing advisories for ferry desk.',
      },
    };
    const v1 = migrateInlandWaterwayState(v0);
    expect(v1.schemaVersion).toBe('chs-inland-waterway/v1');
    expect(v1.enquiryDraft.terminalId).toBe('trm-nw2-pandu-terminal');

    const back = rollbackInlandWaterwayState(v1);
    expect(back.schemaVersion).toBe('chs-inland-waterway/v0');
    expect(back.draft.questionSummary).toBe(v0.draft.questionSummary);
  });

  it('enforces conflict and URL gates in the governance engine with hash-chained audit logs', () => {
    const engine = createWaterwayGovernanceEngine({
      sources: OFFICIAL_SOURCES,
      terminals: WATERWAY_TERMINALS,
      notices: FACILITY_NOTICES,
    });
    const blocked = engine.moderateItem(null, {
      targetKind: 'source',
      targetId: 'src-community-unverified-tariff',
      decision: 'approved',
      reason: 'Attempting to approve conflicting unverified entry',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.status).toBe(409);

    const allowed = engine.moderateItem(null, {
      targetKind: 'source',
      targetId: 'src-iwai-portal',
      decision: 'approved',
      reason: 'Verified official IWAI portal domain and dates',
      actorRef: 'iwai-reviewer-1',
    });
    expect(allowed.ok).toBe(true);
    expect(allowed.audit.prevHash).toBe('GENESIS');
    expect(engine.getAuditLog()).toHaveLength(1);
    expect(projectPublicSources(OFFICIAL_SOURCES).find((s) => s.id === 'src-kerala-swtd').freshness.isStale).toBe(true);
  });
});
