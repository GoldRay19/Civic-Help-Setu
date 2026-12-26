import { describe, expect, it } from 'vitest';
import { OFFICIAL_COVERAGE_RECORDS, PREPARATION_CHECKLIST_ITEMS } from './catalog.js';
import {
  buildChecklistExportText,
  buildFilterFacets,
  buildWorkspaceJsonExport,
  computeMilestoneProgress,
  createAcknowledgementEntry,
  createCommunityObservation,
  createCorrectionDraft,
  evaluateSourceFreshness,
  filterCoverageRecords,
  resolveDocumentDependencies,
  validateSourceRecord,
} from './hubEngine.js';

describe('districtVeterinaryCoverageHub engine (#5457)', () => {
  it('validates every seeded public coverage record with official HTTPS provenance', () => {
    for (const record of OFFICIAL_COVERAGE_RECORDS) {
      const result = validateSourceRecord(record, '2026-12-25');
      expect(result.valid, `${record.id}: ${result.issues.join('; ')}`).toBe(true);
      expect(result.urlCheck.isOfficialDomain).toBe(true);
    }
  });

  it('rejects invalid source records missing metadata, bad dates, or non-gov URLs', () => {
    const invalid = validateSourceRecord({
      id: 'bad-1',
      title: 'Test',
      sourceTitle: '',
      jurisdiction: 'Test',
      responsibleAuthority: 'Auth',
      category: 'mobile_camp',
      layer: 'official_public',
      publishedStatus: 'published_current',
      officialUrl: 'http://unofficial.example.com/notice',
      publicationDate: '2026-12-20',
      effectiveDate: '2026-12-10',
      lastVerifiedDate: 'invalid',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.issues.length).toBeGreaterThanOrEqual(4);
  });

  it('flags stale, archived, unavailable, and broadcaster-report sources accurately', () => {
    const surguja = OFFICIAL_COVERAGE_RECORDS.find((r) => r.id === 'rec-surguja-sakalo-notice');
    expect(evaluateSourceFreshness(surguja, '2026-12-25').level).toBe('fresh');
    expect(evaluateSourceFreshness(surguja, '2027-01-10').isStale).toBe(true);

    const kollamRoster = OFFICIAL_COVERAGE_RECORDS.find((r) => r.id === 'rec-kerala-kollam-roster');
    const kollamFreshness = evaluateSourceFreshness(kollamRoster, '2026-12-25');
    expect(kollamFreshness.isStale).toBe(true);
    expect(kollamFreshness.isUnavailable).toBe(true);
    expect(kollamFreshness.level).toBe('unavailable');

    const pibArchive = OFFICIAL_COVERAGE_RECORDS.find((r) => r.id === 'rec-kerala-pib-archive-2021');
    expect(evaluateSourceFreshness(pibArchive, '2026-12-25').isArchived).toBe(true);

    const airReport = OFFICIAL_COVERAGE_RECORDS.find((r) => r.id === 'rec-kollam-akashvani-report');
    expect(evaluateSourceFreshness(airReport, '2026-12-25').level).toBe('unverified_order');
  });

  it('filters and sorts across jurisdiction, authority, category, layer, staleOnly, and query', () => {
    const facets = buildFilterFacets(OFFICIAL_COVERAGE_RECORDS);
    expect(facets.jurisdictions).toContain('Chhattisgarh · Surguja');
    expect(facets.authorities).toContain('Kerala Animal Husbandry Department');

    const mobile = filterCoverageRecords(OFFICIAL_COVERAGE_RECORDS, { category: 'mobile_camp' });
    expect(mobile).toHaveLength(1);
    expect(mobile[0].id).toBe('rec-kerala-mobile-units');

    const staleOnly = filterCoverageRecords(
      OFFICIAL_COVERAGE_RECORDS,
      { staleOnly: true },
      '2026-12-25',
    );
    expect(staleOnly.some((r) => r.id === 'rec-kerala-kollam-roster')).toBe(true);
    expect(staleOnly.some((r) => r.id === 'rec-kerala-pib-archive-2021')).toBe(true);

    const broadcasterOnly = filterCoverageRecords(OFFICIAL_COVERAGE_RECORDS, {
      layer: 'broadcaster_report',
    });
    expect(broadcasterOnly).toHaveLength(1);

    const byTitle = filterCoverageRecords(OFFICIAL_COVERAGE_RECORDS, { sortBy: 'title_asc' });
    expect(byTitle[0].title.localeCompare(byTitle[1].title)).toBeLessThanOrEqual(0);

    const none = filterCoverageRecords(OFFICIAL_COVERAGE_RECORDS, { query: 'zzzz-no-match' });
    expect(none).toHaveLength(0);
  });

  it('resolves document dependencies and milestone progress accurately', () => {
    const tisHazari = OFFICIAL_COVERAGE_RECORDS.find((r) => r.id === 'rec-delhi-tis-hazari-hosp');
    const docs = resolveDocumentDependencies(tisHazari);
    expect(docs.length).toBeGreaterThanOrEqual(2);

    const zero = computeMilestoneProgress([]);
    expect(zero.percent).toBe(0);
    expect(zero.byMilestone).toHaveLength(6);

    const partial = computeMilestoneProgress(['chk_species_area', 'chk_authority']);
    expect(partial.completed).toBe(2);
    expect(partial.byMilestone[0].status).toBe('completed');

    const full = computeMilestoneProgress(PREPARATION_CHECKLIST_ITEMS.map((i) => i.id));
    expect(full.percent).toBe(100);
  });

  it('segregates private acknowledgements, unverified observations, and correction drafts', () => {
    const ack = createAcknowledgementEntry({
      referenceCode: 'AHD/CAMP/2026/0091',
      office: 'District Veterinary Office',
      channel: 'Desk otp=1234',
      submittedDate: '2026-12-25',
      nextAction: 'Check rescheduled camp notice',
    });
    expect(ack.layer).toBe('private_note');
    expect(ack.referenceMasked).toBe('AHD/***/***/***091');
    expect(ack.redactionCount).toBe(1);
    expect(ack.channel).not.toContain('1234');

    const obs = createCommunityObservation({
      jurisdiction: 'Kollam',
      category: 'listing_stale',
      summary: 'Old notice board date, suspected scam',
    });
    expect(obs.layer).toBe('community_observation');
    expect(obs.verified).toBe(false);
    expect(obs.caution.flagged).toBe(true);

    const cor = createCorrectionDraft({
      recordId: 'rec-kerala-kollam-roster',
      recordTitle: 'Kollam Facilities Roster',
      issueType: 'broken_url',
      details: 'PDF link returned timeout; phone 9876543210 removed.',
    });
    expect(cor.details).not.toContain('9876543210');

    const md = buildChecklistExportText({
      selectedRecord: OFFICIAL_COVERAGE_RECORDS[0],
      completedChecklistIds: ['chk_species_area'],
      acknowledgements: [ack],
      privateNote: 'Ask about vaccine batch. Aadhaar 1234 5678 9012',
      observations: [obs],
      corrections: [cor],
    });
    expect(md).toContain('## Selected Official / Public Record');
    expect(md).toContain('## Private User Notes & Acknowledgement Tracker');
    expect(md).toContain('## Separate: Unverified Community Observation Drafts');
    expect(md).toContain('## Separate: Source Correction Report Drafts');
    expect(md).not.toContain('1234 5678 9012');

    const json = JSON.parse(
      buildWorkspaceJsonExport({
        completedChecklistIds: ['chk_species_area'],
        privateNote: 'PAN ABCDE1234F',
        acknowledgements: [ack],
        observations: [obs],
        corrections: [cor],
      }),
    );
    expect(json.privateNotes.note).not.toContain('ABCDE1234F');
    expect(json.communityObservationsUnverified).toHaveLength(1);
  });
});
