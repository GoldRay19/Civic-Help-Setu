import { describe, expect, it } from 'vitest';
import {
  COMMUNITY_SUBMISSIONS,
  CRZ_HEARING_NOTICES,
  DOCUMENT_PROVENANCE_LOG,
  EDITORIAL_EXPLANATIONS,
  READING_CHECKLIST_PROMPTS,
} from './catalog.js';
import {
  buildEditorialIssuesCsv,
  buildHearingPreparationPack,
  detectConflictsAndDataIssues,
  evaluateDeadlineStatus,
  evaluateFreshness,
  filterAndSortNotices,
  getCommunitySubmissionsForNotice,
  getDocumentAccessibilitySummary,
  getJurisdictionContext,
  getProjectPhases,
  getProvenanceForNotice,
  getPublishableExplanation,
  getVersionTimeline,
  loadTrackerCatalog,
  parseDeadlineWithTimezone,
  parseIsoDateOnly,
  validateNoticeRecord,
} from './trackerEngine.js';

describe('trackerEngine parsing, validation & date boundaries', () => {
  it('validates every catalog notice record has explicit provenance fields and valid URLs', () => {
    for (const notice of CRZ_HEARING_NOTICES) {
      const result = validateNoticeRecord(notice);
      expect(result.errors, `Validation errors for ${notice.id}`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('rejects impossible calendar dates and missing explicit provenance fields', () => {
    expect(parseIsoDateOnly('2026-02-30')).toBeNull();
    expect(parseIsoDateOnly('2024-02-29')).not.toBeNull();
    expect(parseIsoDateOnly('2026-12-27')).not.toBeNull();

    const invalid = validateNoticeRecord({
      id: 'bad-1',
      projectIdentifier: 'X',
      title: 'Bad notice',
      district: 'Test',
      jurisdiction: 'IN-MH',
      issuingAuthority: 'Auth',
      status: 'unknown_status',
      sourceUrl: 'http://insecure.example/test',
      isIllustrativeDemo: false,
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.join(' ')).toContain('effectiveDate');
    expect(invalid.errors.join(' ')).toContain('publicationDate');
    expect(invalid.errors.join(' ')).toContain('lastVerifiedDate');
    expect(invalid.errors.join(' ')).toContain('HTTPS');
  });

  it('evaluates freshness boundaries accurately at 90, 91, 180, and 181 days', () => {
    expect(evaluateFreshness('2026-09-28', '2026-12-27').status).toBe('fresh'); // 90d
    expect(evaluateFreshness('2026-09-27', '2026-12-27').status).toBe('aging'); // 91d
    expect(evaluateFreshness('2026-06-30', '2026-12-27').status).toBe('aging'); // 180d
    expect(evaluateFreshness('2026-06-29', '2026-12-27').status).toBe('stale'); // 181d
    expect(evaluateFreshness('2027-01-01', '2026-12-27').status).toBe('unknown');
    expect(evaluateFreshness(null, '2026-12-27').status).toBe('unknown');
  });

  it('preserves timezone transparency for deadlines and never invents missing timezones', () => {
    const withTz = parseDeadlineWithTimezone('2027-01-08T17:30:00+05:30', 'IST (UTC+05:30)');
    expect(withTz.status).toBe('valid');
    expect(withTz.hasExplicitTimezone).toBe(true);

    const dateOnlyNoTz = parseDeadlineWithTimezone('2026-05-15', null);
    expect(dateOnlyNoTz.status).toBe('valid_date_only');
    expect(dateOnlyNoTz.hasExplicitTimezone).toBe(false);
    expect(dateOnlyNoTz.timezoneLabel).toBeNull();

    expect(evaluateDeadlineStatus(null).status).toBe('unstated');
    expect(
      evaluateDeadlineStatus(
        { deadline: '2026-12-30T17:00:00+05:30', timezone: 'IST (UTC+05:30)' },
        '2026-12-27T12:00:00+05:30'
      ).status
    ).toBe('closing_soon');
    expect(
      evaluateDeadlineStatus(
        { deadline: '2026-12-26T17:00:00+05:30', timezone: 'IST (UTC+05:30)' },
        '2026-12-27T12:00:00+05:30'
      ).status
    ).toBe('closed');
    expect(
      evaluateDeadlineStatus({ deadline: 'invalid-date' }, '2026-12-27T12:00:00+05:30').status
    ).toBe('invalid');
  });

  it('returns jurisdiction-specific guidance without assuming deadlines across jurisdictions', () => {
    const mh = getJurisdictionContext('IN-MH');
    expect(mh.stateName).toBe('Maharashtra');
    expect(mh.timezoneAssumptionAllowed).toBe(false);

    const unknown = getJurisdictionContext('IN-XX');
    expect(unknown.stateName).toBe('Jurisdiction not listed');
    expect(unknown.defaultTimezone).toBeNull();
  });
});

describe('trackerEngine versions, phases, editorial gate, accessibility & filtering', () => {
  it('links revised notices and postponements as separate chronological versions and groups project phases', () => {
    const v1 = CRZ_HEARING_NOTICES.find((n) => n.id === 'demo-rat-jetty-v1');
    const timeline = getVersionTimeline(v1, CRZ_HEARING_NOTICES);
    expect(timeline.map((n) => n.id)).toEqual([
      'demo-rat-jetty-v1',
      'demo-rat-jetty-v2',
      'demo-rat-jetty-v3',
    ]);

    const phases = getProjectPhases('DEMO-MH-RAT-2026-014', CRZ_HEARING_NOTICES);
    expect(phases.map((p) => p.phase)).toEqual(['Phase I', 'Phase II']);
    expect(phases.find((p) => p.phase === 'Phase I').id).toBe('demo-rat-jetty-v3');
  });

  it('enforces the editorial review gate so pending explanations are never published', () => {
    expect(getPublishableExplanation('ed-demo-rat-v3', EDITORIAL_EXPLANATIONS)).not.toBeNull();
    expect(getPublishableExplanation('ed-demo-rat-p2', EDITORIAL_EXPLANATIONS)).toBeNull();
  });

  it('detects cancelled hearings, stale records, missing annexures, broken links, conflicts, and accessibility gaps', () => {
    const v3 = CRZ_HEARING_NOTICES.find((n) => n.id === 'demo-rat-jetty-v3');
    const v3Issues = detectConflictsAndDataIssues(v3, CRZ_HEARING_NOTICES, '2026-12-27');
    expect(v3Issues.some((i) => i.code === 'missing_annexure')).toBe(true);
    expect(v3Issues.some((i) => i.code === 'untagged_pdf')).toBe(true);

    const cancelled = CRZ_HEARING_NOTICES.find((n) => n.id === 'demo-kl-ernakulam-cancelled');
    const cancelIssues = detectConflictsAndDataIssues(cancelled, CRZ_HEARING_NOTICES, '2026-12-27');
    expect(cancelIssues.some((i) => i.code === 'hearing_cancelled')).toBe(true);

    const stale = CRZ_HEARING_NOTICES.find((n) => n.id === 'demo-tn-cuddalore-stale');
    const staleIssues = detectConflictsAndDataIssues(stale, CRZ_HEARING_NOTICES, '2026-12-27');
    const staleCodes = staleIssues.map((i) => i.code);
    expect(staleCodes).toContain('stale_verification');
    expect(staleCodes).toContain('unavailable_source');
    expect(staleCodes).toContain('deadline_text_mismatch');
    expect(staleCodes).toContain('unstated_deadline_timezone');
    expect(staleCodes).toContain('broken_link');
    expect(staleCodes).toContain('missing_map_alt_text');

    const a11ySummary = getDocumentAccessibilitySummary(v3.documents);
    expect(a11ySummary.mapsTotal).toBe(1);
    expect(a11ySummary.mapsWithAltText).toBe(1);
    expect(a11ySummary.missingAnnexures).toBe(1);
  });

  it('filters notices by district, project ID, issuing authority, status, data flag, and search query', () => {
    expect(filterAndSortNotices(CRZ_HEARING_NOTICES, { district: 'Ernakulam' }).map((n) => n.id)).toEqual([
      'demo-kl-ernakulam-cancelled',
    ]);
    expect(
      filterAndSortNotices(CRZ_HEARING_NOTICES, { dataFlag: 'missing_annexures' }).map((n) => n.id)
    ).toEqual(['demo-rat-jetty-v3']);
    expect(
      filterAndSortNotices(CRZ_HEARING_NOTICES, {
        projectIdentifier: 'DEMO-MH-RAT-2026-014',
        status: 'active',
      }).map((n) => n.id)
    ).toEqual(['demo-rat-jetty-p2']);
    expect(
      filterAndSortNotices(CRZ_HEARING_NOTICES, { authority: 'Kerala Coastal Zone Management Authority (KCZMA)' }).length
    ).toBe(1);
  });

  it('links provenance for every indexed document and omits contact details from pack by default', () => {
    for (const notice of CRZ_HEARING_NOTICES) {
      const prov = getProvenanceForNotice(notice, DOCUMENT_PROVENANCE_LOG);
      expect(prov.length, `Missing provenance for ${notice.id}`).toBeGreaterThanOrEqual(
        notice.documents.length
      );
    }

    const v3 = CRZ_HEARING_NOTICES.find((n) => n.id === 'demo-rat-jetty-v3');
    const pack = buildHearingPreparationPack({
      notice: v3,
      allNotices: CRZ_HEARING_NOTICES,
      editorialExplanation: getPublishableExplanation(v3.editorialSummaryId, EDITORIAL_EXPLANATIONS),
      communitySubmissions: getCommunitySubmissionsForNotice(v3.id, COMMUNITY_SUBMISSIONS),
      provenanceEntries: getProvenanceForNotice(v3, DOCUMENT_PROVENANCE_LOG),
      checkedChecklistIds: ['inspect-htl-map'],
      checklistPrompts: READING_CHECKLIST_PROMPTS,
      personalNote: {
        keyConcern: 'Maintain low-tide access.',
        optionalContact: 'private@example.com',
      },
      includePersonalNote: true,
      includeContactDetails: false,
      referenceDate: '2026-12-27',
    });
    expect(pack).toContain('NOT A LEGAL FILING');
    expect(pack).toContain('STRICTLY NON-OFFICIAL');
    expect(pack).toContain('Maintain low-tide access.');
    expect(pack).not.toContain('private@example.com');
    expect(pack).toContain('Personal Contact: Omitted');

    const csv = buildEditorialIssuesCsv([
      { severity: 'high', code: 'broken_link', projectIdentifier: '=SUM(1,2)', noticeId: 'n1', documentTitle: 'Map', message: '404' },
    ]);
    expect(csv).toContain("'=SUM(1,2)");
  });

  it('supports ready, stale, empty, error, and unavailable loader states', async () => {
    expect((await loadTrackerCatalog({ mode: 'error', notices: CRZ_HEARING_NOTICES })).status).toBe('error');
    expect((await loadTrackerCatalog({ mode: 'unavailable', notices: CRZ_HEARING_NOTICES })).status).toBe('unavailable');
    expect((await loadTrackerCatalog({ mode: 'empty', notices: CRZ_HEARING_NOTICES })).status).toBe('empty');
    const stale = await loadTrackerCatalog({ mode: 'stale', notices: CRZ_HEARING_NOTICES });
    expect(stale.status).toBe('stale');
    expect(stale.notices.length).toBeGreaterThan(0);
    expect((await loadTrackerCatalog({ mode: 'ready', notices: CRZ_HEARING_NOTICES })).notices.length).toBe(
      CRZ_HEARING_NOTICES.length
    );
  });
});
