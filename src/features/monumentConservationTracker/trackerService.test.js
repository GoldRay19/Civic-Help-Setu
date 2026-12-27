import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  CONSERVATION_NOTICES,
  HERITAGE_AUTHORITIES,
  PROTECTED_MONUMENTS,
} from './catalog.js';
import { getTranslation } from './i18n.js';
import { REPORT_CATEGORIES, WORK_CATEGORIES } from './schema.js';
import {
  buildAmendmentTimeline,
  buildPrintableVisitUpdate,
  enrichNotices,
  escapeCsvCell,
  exportNoticesToCsv,
  filterEnrichedNotices,
  findDuplicateMonumentNames,
  loadConservationCatalog,
  resolveResponsibleAuthority,
  validateAndCreateSignageReport,
} from './trackerService.js';

const enriched = enrichNotices({
  notices: CONSERVATION_NOTICES,
  monuments: PROTECTED_MONUMENTS,
  authorities: HERITAGE_AUTHORITIES,
  referenceDate: CATALOG_REFERENCE_DATE,
});

describe('trackerService: duplicate names, multi-agency & phased notices', () => {
  it('flags duplicate monument names across distinct identifiers and districts', () => {
    const dupes = findDuplicateMonumentNames(PROTECTED_MONUMENTS);
    expect(dupes.has('ASI-RJ-055')).toBe(true);
    expect(dupes.has('SMA-GJ-019')).toBe(true);
    expect(dupes.has('ASI-KA-104')).toBe(false);
  });

  it('filters by district, authority, emergency category, tender link, and historical toggle', () => {
    const emergencies = filterEnrichedNotices(enriched, {
      workCategory: WORK_CATEGORIES.EMERGENCY_STRUCTURAL_ADVISORY,
    });
    expect(emergencies.length).toBeGreaterThan(0);
    expect(emergencies.every((n) => n.isEmergency)).toBe(true);

    const dausaStepwell = filterEnrichedNotices(enriched, {
      search: 'Royal Stepwell',
      district: 'Dausa',
    });
    expect(dausaStepwell.length).toBe(2);
    expect(dausaStepwell.every((n) => n.monumentId === 'ASI-RJ-055')).toBe(true);

    const withoutHistorical = filterEnrichedNotices(enriched, {
      search: 'Royal Stepwell',
      district: 'Dausa',
      includeHistorical: false,
    });
    expect(withoutHistorical).toHaveLength(1);
    expect(withoutHistorical[0].documentRef).toBe('ASI/JPR/2026/088-CORR');

    const withTender = filterEnrichedNotices(enriched, { sourceFilter: 'with_tender' });
    expect(withTender.length).toBeGreaterThan(0);
    expect(withTender.every((n) => Boolean(n.tenderUrl))).toBe(true);

    const conflicts = filterEnrichedNotices(enriched, { sourceFilter: 'conflicts_only' });
    expect(conflicts.map((c) => c.monumentId)).toEqual(['ASI-MH-208', 'ASI-MH-208']);
  });

  it('builds chronological phased restoration and withdrawn restriction timelines', () => {
    const kaTimeline = buildAmendmentTimeline(enriched, 'ASI-KA-104');
    expect(kaTimeline).toHaveLength(2);
    expect(kaTimeline[0].noticeId).toBe('NTC-KA-104-P2');
    expect(kaTimeline[0].eventType).toBe('amended');
    expect(kaTimeline[1].noticeId).toBe('NTC-KA-104-P1');
    expect(kaTimeline[1].eventType).toBe('reopened');

    const allTimeline = buildAmendmentTimeline(enriched, 'all');
    expect(allTimeline.some((e) => e.eventType === 'withdrawn')).toBe(true);
    expect(allTimeline.some((e) => e.eventType === 'superseded')).toBe(true);
    expect(allTimeline.some((e) => e.eventType === 'emergency_advisory')).toBe(true);
  });

  it('routes reports to the correct custodian per zone on multi-agency sites', () => {
    const core = resolveResponsibleAuthority({ monumentId: 'ASI-MH-208', zone: 'core_monument' });
    expect(core.isMultiAgency).toBe(true);
    expect(core.authority.id).toBe('asi-bengaluru');

    const road = resolveResponsibleAuthority({ monumentId: 'ASI-MH-208', zone: 'approach_road' });
    expect(road.authority.id).toBe('municipal-pune-heritage');

    const forest = resolveResponsibleAuthority({ monumentId: 'ASI-MH-208', zone: 'forest_buffer_trail' });
    expect(forest.authority.id).toBe('state-forest-wildlife');

    const staleContact = resolveResponsibleAuthority({ monumentId: 'SMA-GJ-019', zone: 'core_monument' });
    expect(staleContact.contactWarning).toBeTruthy();
  });

  it('validates signage reports, blocks security details, and redacts personal PII', () => {
    const blocked = validateAndCreateSignageReport({
      monumentId: 'ASI-KA-104',
      zone: 'inner_courtyard',
      category: REPORT_CATEGORIES.DAMAGED_SIGNAGE,
      description: 'CCTV blind spot and guard shift timing leaves east wall open.',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.errors.some((e) => e.includes('Security safeguard'))).toBe(true);

    const ok = validateAndCreateSignageReport({
      monumentId: 'ASI-MH-208',
      zone: 'approach_road',
      category: REPORT_CATEGORIES.MISSING_DIVERSION_SIGN,
      locationHint: 'Lower bus bay near Flat 4',
      description: 'Diversion arrow missing; call 9876543210 or mail visitor@example.com for details.',
      observationDate: '2026-12-26',
    });
    expect(ok.ok).toBe(true);
    expect(ok.report.routedAuthority.id).toBe('municipal-pune-heritage');
    expect(ok.report.description).not.toContain('9876543210');
    expect(ok.report.description).not.toContain('visitor@example.com');
    expect(ok.report.redactionsApplied.length).toBeGreaterThanOrEqual(2);
  });
});

describe('trackerService: printable summary, CSV escaping, i18n & async states', () => {
  it('generates printable school visit update with conflict and duplicate-name warnings', () => {
    const stepwell = PROTECTED_MONUMENTS.find((m) => m.id === 'ASI-RJ-055');
    const summary = buildPrintableVisitUpdate({
      monument: stepwell,
      notices: enriched,
      groupName: 'Class 9 Heritage Club',
    });
    expect(summary.plainText).toContain('Class 9 Heritage Club');
    expect(summary.plainText).toContain('DISAMBIGUATION NOTE');
    expect(summary.plainText).toContain('ASI-RJ-055');
    expect(summary.plainText).toContain('ASI/JPR/2026/088-CORR');

    const multi = PROTECTED_MONUMENTS.find((m) => m.id === 'ASI-MH-208');
    const multiSummary = buildPrintableVisitUpdate({ monument: multi, notices: enriched });
    expect(multiSummary.hasConflict).toBe(true);
    expect(multiSummary.plainText).toContain('Conflicting notices');
  });

  it('neutralizes CSV spreadsheet formula injection', () => {
    expect(escapeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
    const csv = exportNoticesToCsv(enriched.slice(0, 2));
    expect(csv).toContain('notice_id');
    expect(csv).toContain('last_verified_date');
    expect(csv).toContain('tender_url');
  });

  it('falls back safely for unknown language codes', () => {
    expect(getTranslation('hi').tabs.directory).toContain('निर्देशिका');
    expect(getTranslation('mr').tabs.report).toContain('फलक');
    expect(getTranslation('xx').tabs.directory).toBe('Directory & Notices');
  });

  it('handles normal, error, and unavailable source load modes', async () => {
    const normal = await loadConservationCatalog({ simulateMode: 'normal' });
    expect(normal.sourceAvailable).toBe(true);
    expect(normal.notices.length).toBeGreaterThan(0);

    await expect(loadConservationCatalog({ simulateMode: 'error' })).rejects.toThrow(/Unable to reach/);

    const unavail = await loadConservationCatalog({ simulateMode: 'unavailable' });
    expect(unavail.sourceAvailable).toBe(false);
    expect(unavail.notices).toEqual([]);
  });
});
