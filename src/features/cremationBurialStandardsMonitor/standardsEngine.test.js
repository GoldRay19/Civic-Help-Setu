import { describe, expect, it } from 'vitest';
import { INITIAL_DISCLOSURE_RECORDS } from './catalog.js';
import {
  buildExportBundle,
  createCorrectionReport,
  createPrivateNote,
  createUserObservation,
  detectSourceConflicts,
  diffDisclosureVersions,
  evaluateRecordTrustState,
  filterDisclosureRecords,
  formatChecklistAsCsv,
  formatExportAsMarkdown,
  getAllowedNextStages,
  transitionRecordStage,
  updateMilestoneStatus,
  validateOfficialSource,
} from './standardsEngine.js';

const REF_DATE = '2026-12-25';

describe('standardsEngine — source validation & conflicts (#5455)', () => {
  it('validates a complete, fresh official source', () => {
    const result = validateOfficialSource(INITIAL_DISCLOSURE_RECORDS[0].officialSource, {
      referenceDate: REF_DATE,
    });
    expect(result.isValid).toBe(true);
    expect(result.isStale).toBe(false);
    expect(result.urlCheck.isOfficialDomain).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('flags missing fields, unsafe URLs, and future last-verified dates', () => {
    const result = validateOfficialSource(
      {
        title: '',
        url: 'http://insecure.example.com',
        jurisdiction: '',
        publicationDate: '2026-10-01',
        effectiveDate: 'invalid',
        lastVerifiedDate: '2027-01-01',
      },
      { referenceDate: REF_DATE },
    );
    expect(result.isValid).toBe(false);
    expect(result.issues.length).toBeGreaterThanOrEqual(4);
    expect(result.issues.some((m) => m.includes('HTTPS'))).toBe(true);
    expect(result.issues.some((m) => m.includes('future'))).toBe(true);
  });

  it('flags stale disclosures exceeding the 180-day threshold', () => {
    const staleRecord = INITIAL_DISCLOSURE_RECORDS.find((r) => r.id === 'cbsm-ka-003');
    const trust = evaluateRecordTrustState(staleRecord, { referenceDate: REF_DATE });
    expect(trust.isStale).toBe(true);
    expect(trust.flagKey).toBe('stale');
    expect(trust.sourceValidation.ageDays).toBeGreaterThan(180);
  });

  it('detects conflicting active official sources and ignores historical superseded records', () => {
    const conflictRecord = INITIAL_DISCLOSURE_RECORDS.find((r) => r.id === 'cbsm-dl-002');
    const conflict = detectSourceConflicts(conflictRecord);
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.sourcesCompared).toBe(2);

    const trust = evaluateRecordTrustState(conflictRecord, { referenceDate: REF_DATE });
    expect(trust.flagKey).toBe('conflict');

    const supersededRecord = INITIAL_DISCLOSURE_RECORDS.find((r) => r.id === 'cbsm-nat-005');
    expect(detectSourceConflicts(supersededRecord).hasConflict).toBe(false);
    expect(evaluateRecordTrustState(supersededRecord, { referenceDate: REF_DATE }).flagKey).toBe(
      'superseded',
    );
  });

  it('computes field-level diffs between disclosure versions', () => {
    const [older, newer] = INITIAL_DISCLOSURE_RECORDS[0].versionHistory;
    const diffs = diffDisclosureVersions(older, newer);
    expect(diffs.length).toBeGreaterThanOrEqual(2);
    expect(diffs.some((d) => d.field === 'accessibilityCheck')).toBe(true);
  });
});

describe('standardsEngine — workflow transitions & layer separation (#5455)', () => {
  it('allows valid workflow transitions and appends immutable audit history', () => {
    const base = INITIAL_DISCLOSURE_RECORDS[0];
    const res = transitionRecordStage(base, {
      toStage: 'under_review',
      note: 'Queued for annual portal verification check.',
      timestamp: '2026-12-25T10:00:00Z',
    });
    expect(res.ok).toBe(true);
    expect(res.record.processStage).toBe('under_review');
    expect(res.record.statusHistory.length).toBe(base.statusHistory.length + 1);
    expect(base.processStage).toBe('published_standard');
  });

  it('rejects disallowed transitions, missing reason notes, and PII in notes', () => {
    const archived = { ...INITIAL_DISCLOSURE_RECORDS[0], processStage: 'archived' };
    expect(getAllowedNextStages('archived')).toEqual([]);
    expect(
      transitionRecordStage(archived, { toStage: 'published_standard', note: 'Reopen' }).ok,
    ).toBe(false);

    const missingNote = transitionRecordStage(INITIAL_DISCLOSURE_RECORDS[0], {
      toStage: 'under_review',
      note: '   ',
    });
    expect(missingNote.ok).toBe(false);

    const piiNote = transitionRecordStage(INITIAL_DISCLOSURE_RECORDS[0], {
      toStage: 'under_review',
      note: 'Checked by phone 9876543210',
    });
    expect(piiNote.ok).toBe(false);
    expect(piiNote.error).toContain('sensitive');
  });

  it('updates follow-up milestones safely without altering official source metadata', () => {
    const base = INITIAL_DISCLOSURE_RECORDS[0];
    const res = updateMilestoneStatus(base, 'ms-mh-02', 'in_progress');
    expect(res.ok).toBe(true);
    expect(res.record.followUpMilestones.find((m) => m.id === 'ms-mh-02').status).toBe(
      'in_progress',
    );
    expect(res.record.officialSource).toEqual(base.officialSource);
  });

  it('separates unverified observations, correction reports, and private notes and blocks PII/unsafe URLs', () => {
    const obs = createUserObservation({
      recordId: 'cbsm-mh-001',
      summary: 'Notice board at main gate was partially faded on morning visit.',
      observedDate: REF_DATE,
      suggestedUrl: 'https://portal.mcgm.gov.in/',
    });
    expect(obs.ok).toBe(true);
    expect(obs.observation.verificationStatus).toBe('unverified');
    expect(obs.observation.layer).toBe('observation');

    expect(
      createUserObservation({
        recordId: 'cbsm-mh-001',
        summary: 'Call 9876543210 for updated hours',
        observedDate: REF_DATE,
      }).ok,
    ).toBe(false);

    expect(
      createUserObservation({
        recordId: 'cbsm-mh-001',
        summary: 'Valid length observation description',
        observedDate: REF_DATE,
        suggestedUrl: 'javascript:alert(1)',
      }).ok,
    ).toBe(false);

    const rep = createCorrectionReport({
      recordId: 'cbsm-ka-003',
      issueType: 'stale_source',
      description: 'The listed verification date is over 6 months old and needs portal re-check.',
      suggestedSourceUrl: 'https://bbmp.gov.in/',
      reportedDate: REF_DATE,
    });
    expect(rep.ok).toBe(true);
    expect(rep.report.verificationStatus).toBe('pending_review');

    const note = createPrivateNote({
      recordId: 'cbsm-mh-001',
      text: 'Re-check portal notice before submitting enquiry.',
    });
    expect(note.ok).toBe(true);
    expect(note.note.visibility).toBe('local_only');
  });

  it('filters records by query, jurisdiction, facility type, stage, and freshness flag', () => {
    expect(
      filterDisclosureRecords(INITIAL_DISCLOSURE_RECORDS, { dataFlag: 'conflict' }, { referenceDate: REF_DATE }).map(
        (r) => r.id,
      ),
    ).toEqual(['cbsm-dl-002']);

    expect(
      filterDisclosureRecords(INITIAL_DISCLOSURE_RECORDS, { dataFlag: 'stale' }, { referenceDate: REF_DATE }).map(
        (r) => r.id,
      ),
    ).toEqual(['cbsm-ka-003']);

    expect(
      filterDisclosureRecords(INITIAL_DISCLOSURE_RECORDS, { query: 'burial' }, { referenceDate: REF_DATE }).length,
    ).toBeGreaterThanOrEqual(2);

    expect(
      filterDisclosureRecords(INITIAL_DISCLOSURE_RECORDS, { jurisdictionId: 'up-ulb' }, { referenceDate: REF_DATE }).map(
        (r) => r.id,
      ),
    ).toEqual(['cbsm-up-004']);
  });

  it('builds redacted JSON, Markdown, and CSV exports keeping layers separated', () => {
    const bundle = buildExportBundle({
      record: INITIAL_DISCLOSURE_RECORDS[0],
      observations: [
        {
          recordId: 'cbsm-mh-001',
          observedDate: REF_DATE,
          category: 'display_board',
          summary: 'Board note with accidental Aadhaar 1234 5678 9012',
        },
      ],
      privateNotes: [{ recordId: 'cbsm-mh-001', text: 'Email user@example.org reminder' }],
      checkedChecklistIds: ['chk-jurisdiction'],
      redact: true,
      referenceDate: REF_DATE,
    });

    expect(bundle.unverifiedObservations[0].summary).not.toContain('1234 5678 9012');
    expect(bundle.privateLocalNotes[0].text).not.toContain('user@example.org');

    const md = formatExportAsMarkdown(bundle);
    expect(md).toContain('UNVERIFIED');
    expect(md).toContain('Private Local Notes');
    expect(md).toContain('- [x] (Authority & Source)');

    const csv = formatChecklistAsCsv(bundle);
    expect(csv).toContain('"Checked"');
    expect(csv).toContain('"Pending"');
  });
});
