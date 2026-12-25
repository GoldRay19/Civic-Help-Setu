import { describe, it, expect } from 'vitest';
import {
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  DEFAULT_REFERENCE_DATE,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  PUBLIC_SCHEDULE_RECORDS,
  RESPONSIBLE_AUTHORITIES,
  SCHEMA_VERSION,
  SOURCE_REVIEW_STATES,
  buildStructuredGrievanceSummary,
  computeRecordFingerprint,
  computeStableId,
  createDefaultFilters,
  createCanalGovernanceEngine,
  evaluateWaterAccessGrievance,
  evaluateSourceFreshness,
  exportGrievanceChecklistBundle,
  hasForbiddenCanalPII,
  isValidIsoDate,
  migrateIrrigationCanalState,
  prepareSummarySharePayload,
  projectPublicScheduleRecords,
  projectPublicSources,
  rollbackIrrigationCanalState,
  searchAndFilterCanalWorkspace,
  validateAndPrepareEvidenceFile,
  validateAuthorityMapping,
  validateWaterAccessIntake,
  validateOfficialUrl,
  validateRotationScheduleRecord,
  validateSourceRecord,
} from './irrigationCanalService.js';
import {
  CONFLICTING_SOURCE_FIXTURE,
  INCOMPLETE_SOURCE_FIXTURE,
  INVALID_URL_SAMPLES,
  LEGACY_V0_STORAGE_STATE,
  PII_TAINTED_PAYLOADS,
  STALE_SOURCE_FIXTURE,
  VALID_GRIEVANCE_INTAKE,
  VALID_PUBLIC_SCHEDULE_RECORD,
  makeActiveScriptPdf,
  makeMinimalJpegWithExifGps,
  makeSpoofedHtmlAsPng,
  makeValidMinimalPdf,
} from '../data/__fixtures__/irrigationCanalFixtures.js';

describe('irrigationCanalService (#4343)', () => {
  it('covers all 5 authority levels and records primary-source provenance', () => {
    const levels = new Set(RESPONSIBLE_AUTHORITIES.map((a) => a.level));
    for (const expected of AUTHORITY_LEVELS.map((l) => l.id)) {
      expect(levels.has(expected)).toBe(true);
    }

    for (const src of OFFICIAL_SOURCES) {
      expect(src.sourceName).toBeTruthy();
      expect(src.authority).toBeTruthy();
      expect(src.jurisdiction).toBeTruthy();
      expect(typeof src.reviewIntervalDays).toBe('number');
      expect(Object.values(BINDING_NATURE)).toContain(src.bindingNature);
    }
  });

  it('validates official HTTPS URLs, calendar dates, date ranges, and authority mappings', () => {
    expect(validateOfficialUrl('https://wr.maharashtra.gov.in/').ok).toBe(true);
    for (const bad of INVALID_URL_SAMPLES) {
      expect(validateOfficialUrl(bad).ok, bad).toBe(false);
    }

    expect(isValidIsoDate('2026-12-23')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('23-12-2026')).toBe(false);

    expect(validateAuthorityMapping('state', 'auth-state-maharashtra-wrd', 'Maharashtra').ok).toBe(true);
    expect(validateAuthorityMapping('state', 'auth-state-maharashtra-wrd', 'Delhi').ok).toBe(false);
    expect(validateAuthorityMapping('central', 'auth-state-maharashtra-wrd', 'Maharashtra').ok).toBe(false);

    const badDateRange = validateWaterAccessIntake(
      {
        ...VALID_GRIEVANCE_INTAKE,
        writtenNoticeDate: '2026-12-15',
        incidentDate: '2026-12-01',
      },
      DEFAULT_REFERENCE_DATE
    );
    expect(badDateRange.ok).toBe(false);
    expect(badDateRange.errors.some((e) => e.includes('Written notice date'))).toBe(true);
  });

  it('detects stale sources, conflicting rules, incomplete fields, and rejects PII', () => {
    const staleEval = evaluateSourceFreshness(STALE_SOURCE_FIXTURE, DEFAULT_REFERENCE_DATE);
    expect(staleEval.isStale).toBe(true);
    expect(staleEval.requiresCaution).toBe(true);

    const conflictEval = evaluateSourceFreshness(CONFLICTING_SOURCE_FIXTURE, DEFAULT_REFERENCE_DATE);
    expect(conflictEval.hasConflict).toBe(true);
    expect(conflictEval.requiresCaution).toBe(true);

    const incompleteCheck = validateSourceRecord(INCOMPLETE_SOURCE_FIXTURE, DEFAULT_REFERENCE_DATE);
    expect(incompleteCheck.ok).toBe(false);
    expect(incompleteCheck.missingFields).toEqual(
      expect.arrayContaining(['authority', 'url', 'issueDate', 'lastCheckedAt'])
    );

    expect(hasForbiddenCanalPII(PII_TAINTED_PAYLOADS.withAadhaar)).toBe(true);
    expect(hasForbiddenCanalPII(PII_TAINTED_PAYLOADS.withPhone)).toBe(true);
    expect(hasForbiddenCanalPII(PII_TAINTED_PAYLOADS.withEmail)).toBe(true);
    expect(hasForbiddenCanalPII(PII_TAINTED_PAYLOADS.withPan)).toBe(true);
    expect(hasForbiddenCanalPII(VALID_GRIEVANCE_INTAKE)).toBe(false);
  });

  it('produces stable deterministic IDs and suppresses duplicate ingestion & flags', () => {
    const fp1 = computeRecordFingerprint(['MUM/1', 'rotation_schedule', 'Maharashtra']);
    const fp2 = computeRecordFingerprint(['mum/1 ', 'rotation_schedule', 'maharashtra']);
    expect(fp1).toBe(fp2);
    expect(computeStableId('rec', [fp1])).toBe(computeStableId('rec', [fp2]));

    const engine = createCanalGovernanceEngine();
    const firstRec = engine.submitPublicScheduleRecord(VALID_PUBLIC_SCHEDULE_RECORD);
    expect(firstRec.record.bindingNature).toBe(BINDING_NATURE.UNVERIFIED_SUBMISSION);
    expect(firstRec.record.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    expect(() => engine.submitPublicScheduleRecord(VALID_PUBLIC_SCHEDULE_RECORD)).toThrow(
      /identical canal record/i
    );

    engine.submitFlagOrCorrection({
      sourceId: 'src-mh-mwr-act-2017',
      reportedIssue: 'Updated circular PDF URL published on MahaSahakar.',
    });
    expect(() =>
      engine.submitFlagOrCorrection({
        sourceId: 'src-mh-mwr-act-2017',
        reportedIssue: 'Updated circular PDF URL published on MahaSahakar.',
      })
    ).toThrow(/identical source correction/i);
  });

  it('supports combined filters, transparent sorting, match reasons, and scrubs public projections', () => {
    const res = searchAndFilterCanalWorkspace(
      {
        ...createDefaultFilters(),
        jurisdiction: 'Maharashtra',
        query: 'rotation',
        sortBy: 'newest',
      },
      { records: PUBLIC_SCHEDULE_RECORDS, sources: OFFICIAL_SOURCES, asOfDate: DEFAULT_REFERENCE_DATE }
    );
    expect(res.records.length).toBeGreaterThan(0);
    expect(res.records.every((r) => r.jurisdiction === 'Maharashtra')).toBe(true);
    expect(res.records[0].matchReasons.length).toBeGreaterThan(0);
    expect(res.orderingExplanation).toMatch(/never ranks legal merits/i);

    const staleSorted = searchAndFilterCanalWorkspace(
      { ...createDefaultFilters(), sortBy: 'staleness' },
      { records: PUBLIC_SCHEDULE_RECORDS, sources: OFFICIAL_SOURCES, asOfDate: DEFAULT_REFERENCE_DATE }
    );
    expect(staleSorted.records[0].freshness.requiresCaution).toBe(true);

    const projectedRecs = projectPublicScheduleRecords([
      {
        ...VALID_PUBLIC_SCHEDULE_RECORD,
        id: 'rec-priv-test',
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        summary: 'Call 9820112233 or email test@example.org for plot 101 dispute',
        actorRef: 'canl-secret-user',
      },
    ]);
    expect(projectedRecs[0].actorRef).toBeUndefined();
    expect(projectedRecs[0].summary).toContain('Unverified / awaiting verification');
    expect(projectedRecs[0].summary).not.toContain('9820112233');
    expect(projectedRecs[0].summary).not.toContain('test@example.org');

    const projectedSources = projectPublicSources([STALE_SOURCE_FIXTURE], DEFAULT_REFERENCE_DATE);
    expect(projectedSources[0].freshness.isStale).toBe(true);
  });

  it('validates & strips EXIF/GPS/PDF Info, rejects unsafe/spoofed/duplicate uploads, and notes residual risks', async () => {
    const noConsent = await validateAndPrepareEvidenceFile({
      file: { name: 'notice.jpg', type: 'image/jpeg', bytes: makeMinimalJpegWithExifGps() },
      consentConfirmed: false,
    });
    expect(noConsent.ok).toBe(false);
    expect(noConsent.error.code).toBe('CONSENT_REQUIRED');

    const jpgRes = await validateAndPrepareEvidenceFile({
      file: { name: 'My_Canal_Notice_98201.jpg', type: 'image/jpeg', bytes: makeMinimalJpegWithExifGps() },
      consentConfirmed: true,
    });
    expect(jpgRes.ok).toBe(true);
    expect(jpgRes.attachment.gpsFound).toBe(true);
    expect(jpgRes.attachment.metadataRemoved).toEqual(expect.arrayContaining(['exif', 'gps']));
    expect(jpgRes.attachment.residualRiskNotice).toContain('not auto-redacted');

    // Duplicate SHA-256 detection
    const dupRes = await validateAndPrepareEvidenceFile({
      file: { name: 'copy.jpg', type: 'image/jpeg', bytes: makeMinimalJpegWithExifGps() },
      existingAttachments: [jpgRes.attachment],
      consentConfirmed: true,
    });
    expect(dupRes.ok).toBe(false);
    expect(dupRes.error.code).toBe('duplicate');

    // Active JS PDF rejected
    const activePdfRes = await validateAndPrepareEvidenceFile({
      file: { name: 'bad.pdf', type: 'application/pdf', bytes: makeActiveScriptPdf() },
      consentConfirmed: true,
    });
    expect(activePdfRes.ok).toBe(false);
    expect(activePdfRes.error.code).toBe('pdf_active_content');

    // Spoofed HTML disguised as PNG rejected
    const spoofRes = await validateAndPrepareEvidenceFile({
      file: { name: 'fake.png', type: 'image/png', bytes: makeSpoofedHtmlAsPng() },
      consentConfirmed: true,
    });
    expect(spoofRes.ok).toBe(false);

    // Valid PDF strips /Info
    const validPdfRes = await validateAndPrepareEvidenceFile({
      file: { name: 'minutes.pdf', type: 'application/pdf', bytes: makeValidMinimalPdf() },
      consentConfirmed: true,
    });
    expect(validPdfRes.ok).toBe(true);
    expect(validPdfRes.attachment.metadataRemoved).toContain('document_info');
  });

  it('enforces RBAC, conflict/incomplete guards, appeal flow, and hash-chained audit logs', () => {
    const engine = createCanalGovernanceEngine({ enforceClientPermission: true });
    const citizen = { id: 'cit-1', role: 'citizen' };
    const admin = { id: 'adm-1', role: 'admin' };

    expect(() =>
      engine.moderateItem(citizen, {
        targetKind: 'source',
        targetId: 'src-mh-mwr-act-2017',
        decision: SOURCE_REVIEW_STATES.RETIRED,
        reason: 'Trying without admin role',
      })
    ).toThrow(/Not allowed/i);

    // Unresolved conflict cannot be approved
    expect(() =>
      engine.moderateItem(admin, {
        targetKind: 'source',
        targetId: 'src-mh-rotation-guideline-conflict',
        decision: SOURCE_REVIEW_STATES.APPROVED,
        reason: 'Cannot approve while conflict unresolved',
      })
    ).toThrow(/conflict/i);

    // Incomplete source cannot be approved without filling missing URL & issueDate
    expect(() =>
      engine.moderateItem(admin, {
        targetKind: 'source',
        targetId: 'src-wua-roster-guideline-incomplete',
        decision: SOURCE_REVIEW_STATES.APPROVED,
        reason: 'Incomplete fields',
      })
    ).toThrow(/incomplete/i);

    const sub = engine.submitFlagOrCorrection({
      sourceId: 'src-mh-mwr-act-2017',
      reportedIssue: 'Check latest Maharashtra Irrigation Authority circular number for Roster.',
    });

    const rejected = engine.moderateItem(admin, {
      targetKind: 'submission',
      targetId: sub.submission.id,
      decision: SOURCE_REVIEW_STATES.REJECTED,
      reason: 'Missing circular number citation.',
    });
    expect(rejected.item.reviewStatus).toBe(SOURCE_REVIEW_STATES.REJECTED);

    const appealed = engine.appealModeration(citizen, {
      targetKind: 'submission',
      targetId: sub.submission.id,
      reason: 'Added verified circular citation reference from MahaSahakar.',
    });
    expect(appealed.item.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    const audit = engine.getAuditLog(admin);
    expect(audit.length).toBe(3);
    expect(audit[1].prevHash).toBe(audit[0].entryHash);
    expect(audit[2].prevHash).toBe(audit[1].entryHash);
  });

  it('requires review confirmation before sharing, keeps citations in exports, and migrates/rolls back safely', () => {
    const evalResult = evaluateWaterAccessGrievance(VALID_GRIEVANCE_INTAKE, OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    expect(evalResult.noticeWindowMet).toBe(true);

    const draftText = buildStructuredGrievanceSummary({
      intake: VALID_GRIEVANCE_INTAKE,
      evaluation: evalResult,
      checkedItemIds: ['chk_canal_roster'],
      citedSources: evalResult.matchingSources,
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(draftText).toContain(OFFICIAL_HANDOFF_NOTICE.body);
    expect(draftText).toContain('Last Checked:');

    const unconfirmed = prepareSummarySharePayload({
      summaryText: draftText,
      reviewedByUser: false,
      citedSources: evalResult.matchingSources,
    });
    expect(unconfirmed.ok).toBe(false);

    const confirmed = prepareSummarySharePayload({
      summaryText: draftText,
      reviewedByUser: true,
      citedSources: evalResult.matchingSources,
    });
    expect(confirmed.ok).toBe(true);

    const mdExport = exportGrievanceChecklistBundle({
      format: 'markdown',
      intake: VALID_GRIEVANCE_INTAKE,
      evaluation: evalResult,
      checkedItemIds: ['chk_canal_roster'],
      citedSources: evalResult.matchingSources,
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(mdExport.content).toContain('NOT SUBMITTED');
    expect(mdExport.content).toContain('Last Checked:');

    const jsonExport = exportGrievanceChecklistBundle({
      format: 'json',
      intake: VALID_GRIEVANCE_INTAKE,
      evaluation: evalResult,
      checkedItemIds: ['chk_canal_roster'],
      citedSources: evalResult.matchingSources,
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    const parsedJson = JSON.parse(jsonExport.content);
    expect(parsedJson.officialSubmissionOccurred).toBe(false);
    expect(parsedJson.registrationRequired).toBe(false);
    expect(parsedJson.citations.length).toBeGreaterThan(0);

    const migrated = migrateIrrigationCanalState(LEGACY_V0_STORAGE_STATE);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.migratedFrom).toBe('chs-irrigation-canal/v0');
    expect(migrated.summaryDraft).toBe('Legacy v0 draft text');

    const rolledBack = rollbackIrrigationCanalState(migrated);
    expect(rolledBack.schemaVersion).toBe('chs-irrigation-canal/v0');
    expect(rolledBack.summaryDraft).toBe('Legacy v0 draft text');
  });

  it('rejects invalid canal record shapes cleanly', () => {
    const invalid = validateRotationScheduleRecord({ canalCode: '!!', canalName: 'A', recordType: 'bad', title: 'x', recordDate: '2099-01-01', summary: 'short' }, DEFAULT_REFERENCE_DATE);
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(4);
  });
});
