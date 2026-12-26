import { describe, it, expect } from 'vitest';
import {
  AUDIT_AVAILABILITY_STATUS,
  AUDIT_GUIDE_RECORDS,
  AUDIT_JURISDICTION_TIERS,
  AUDIT_VERIFICATION_STATUS,
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  DEFAULT_REFERENCE_DATE,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  PUBLIC_SOCIETY_RECORDS,
  RESPONSIBLE_AUTHORITIES,
  SCHEMA_VERSION,
  SOURCE_REVIEW_STATES,
  buildAuditGuidePrintableSummary,
  buildStructuredComplaintSummary,
  computeRecordFingerprint,
  computeStableId,
  createAuditGuideRegistry,
  createDefaultFilters,
  createSourceGovernanceEngine,
  detectDuplicateAuditGuideRecords,
  evaluateAuditGuideStatus,
  evaluateAuditMemberJourney,
  evaluateComplaintPreparation,
  evaluateSourceFreshness,
  exportComplaintChecklistBundle,
  filterAuditGuideByJurisdiction,
  hasForbiddenCooperativePII,
  isValidIsoDate,
  migrateCooperativeHousingState,
  prepareSummarySharePayload,
  projectPublicSocietyRecords,
  projectPublicSources,
  redactSensitiveAuditText,
  rollbackCooperativeHousingState,
  searchAndFilterCooperativeWorkspace,
  validateAndPrepareEvidenceFile,
  validateAuditGuideRecord,
  validateAuthorityMapping,
  validateComplaintPreparationIntake,
  validateOfficialUrl,
  validateSocietyRecord,
  validateSourceRecord,
} from './cooperativeHousingService.js';
import {
  CONFLICTING_SOURCE_FIXTURE,
  INCOMPLETE_SOURCE_FIXTURE,
  INVALID_URL_SAMPLES,
  LEGACY_V0_STORAGE_STATE,
  PII_TAINTED_PAYLOADS,
  STALE_SOURCE_FIXTURE,
  VALID_COMPLAINT_INTAKE,
  VALID_PUBLIC_SOCIETY_RECORD,
  makeActiveScriptPdf,
  makeMinimalJpegWithExifGps,
  makeSpoofedHtmlAsPng,
  makeValidMinimalPdf,
} from '../data/__fixtures__/cooperativeHousingFixtures.js';

describe('cooperativeHousingService (#4350)', () => {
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
    expect(validateOfficialUrl('https://mahasahakar.maharashtra.gov.in/').ok).toBe(true);
    for (const bad of INVALID_URL_SAMPLES) {
      expect(validateOfficialUrl(bad).ok, bad).toBe(false);
    }

    expect(isValidIsoDate('2026-12-23')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('23-12-2026')).toBe(false);

    expect(validateAuthorityMapping('state', 'auth-state-maharashtra-rcs', 'Maharashtra').ok).toBe(true);
    expect(validateAuthorityMapping('state', 'auth-state-maharashtra-rcs', 'Delhi').ok).toBe(false);
    expect(validateAuthorityMapping('central', 'auth-state-maharashtra-rcs', 'Maharashtra').ok).toBe(false);

    const badDateRange = validateComplaintPreparationIntake(
      {
        ...VALID_COMPLAINT_INTAKE,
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

    expect(hasForbiddenCooperativePII(PII_TAINTED_PAYLOADS.withAadhaar)).toBe(true);
    expect(hasForbiddenCooperativePII(PII_TAINTED_PAYLOADS.withPhone)).toBe(true);
    expect(hasForbiddenCooperativePII(PII_TAINTED_PAYLOADS.withEmail)).toBe(true);
    expect(hasForbiddenCooperativePII(PII_TAINTED_PAYLOADS.withPan)).toBe(true);
    expect(hasForbiddenCooperativePII(VALID_COMPLAINT_INTAKE)).toBe(false);
  });

  it('produces stable deterministic IDs and suppresses duplicate ingestion & flags', () => {
    const fp1 = computeRecordFingerprint(['MUM/1', 'agm_minutes', 'Maharashtra']);
    const fp2 = computeRecordFingerprint(['mum/1 ', 'AGM_MINUTES', 'maharashtra']);
    expect(fp1).toBe(fp2);
    expect(computeStableId('rec', [fp1])).toBe(computeStableId('rec', [fp2]));

    const engine = createSourceGovernanceEngine();
    const firstRec = engine.submitPublicSocietyRecord(VALID_PUBLIC_SOCIETY_RECORD);
    expect(firstRec.record.bindingNature).toBe(BINDING_NATURE.UNVERIFIED_SUBMISSION);
    expect(firstRec.record.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    expect(() => engine.submitPublicSocietyRecord(VALID_PUBLIC_SOCIETY_RECORD)).toThrow(
      /identical society record/i
    );

    engine.submitFlagOrCorrection({
      sourceId: 'src-mh-mcs-act-1960',
      reportedIssue: 'Updated circular PDF URL published on MahaSahakar.',
    });
    expect(() =>
      engine.submitFlagOrCorrection({
        sourceId: 'src-mh-mcs-act-1960',
        reportedIssue: 'Updated circular PDF URL published on MahaSahakar.',
      })
    ).toThrow(/identical source correction/i);
  });

  it('supports combined filters, transparent sorting, match reasons, and scrubs public projections', () => {
    const res = searchAndFilterCooperativeWorkspace(
      {
        ...createDefaultFilters(),
        jurisdiction: 'Maharashtra',
        query: 'AGM',
        sortBy: 'newest',
      },
      { records: PUBLIC_SOCIETY_RECORDS, sources: OFFICIAL_SOURCES, asOfDate: DEFAULT_REFERENCE_DATE }
    );
    expect(res.records.length).toBeGreaterThan(0);
    expect(res.records.every((r) => r.jurisdiction === 'Maharashtra')).toBe(true);
    expect(res.records[0].matchReasons.length).toBeGreaterThan(0);
    expect(res.orderingExplanation).toMatch(/never ranks legal merits/i);

    const staleSorted = searchAndFilterCooperativeWorkspace(
      { ...createDefaultFilters(), sortBy: 'staleness' },
      { records: PUBLIC_SOCIETY_RECORDS, sources: OFFICIAL_SOURCES, asOfDate: DEFAULT_REFERENCE_DATE }
    );
    expect(staleSorted.records[0].freshness.requiresCaution).toBe(true);

    const projectedRecs = projectPublicSocietyRecords([
      {
        ...VALID_PUBLIC_SOCIETY_RECORD,
        id: 'rec-priv-test',
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        summary: 'Call 9820112233 or email test@example.org for flat 101 dispute',
        actorRef: 'cohs-secret-user',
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
      file: { name: 'My_Society_Notice_98201.jpg', type: 'image/jpeg', bytes: makeMinimalJpegWithExifGps() },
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
    const engine = createSourceGovernanceEngine({ enforceClientPermission: true });
    const citizen = { id: 'cit-1', role: 'citizen' };
    const admin = { id: 'adm-1', role: 'admin' };

    expect(() =>
      engine.moderateItem(citizen, {
        targetKind: 'source',
        targetId: 'src-mh-mcs-act-1960',
        decision: SOURCE_REVIEW_STATES.RETIRED,
        reason: 'Trying without admin role',
      })
    ).toThrow(/Not allowed/i);

    // Unresolved conflict cannot be approved
    expect(() =>
      engine.moderateItem(admin, {
        targetKind: 'source',
        targetId: 'src-mh-model-byelaws-conflict',
        decision: SOURCE_REVIEW_STATES.APPROVED,
        reason: 'Cannot approve while conflict unresolved',
      })
    ).toThrow(/conflict/i);

    // Incomplete source cannot be approved without filling missing URL & issueDate
    expect(() =>
      engine.moderateItem(admin, {
        targetKind: 'source',
        targetId: 'src-institutional-panel-auditor-incomplete',
        decision: SOURCE_REVIEW_STATES.APPROVED,
        reason: 'Incomplete fields',
      })
    ).toThrow(/incomplete/i);

    const sub = engine.submitFlagOrCorrection({
      sourceId: 'src-mh-mcs-act-1960',
      reportedIssue: 'Check latest Maharashtra Registrar circular number for Form O.',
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
    const evalResult = evaluateComplaintPreparation(VALID_COMPLAINT_INTAKE, OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    expect(evalResult.noticeWindowMet).toBe(true);

    const draftText = buildStructuredComplaintSummary({
      intake: VALID_COMPLAINT_INTAKE,
      evaluation: evalResult,
      checkedItemIds: ['chk_reg_cert'],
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

    const mdExport = exportComplaintChecklistBundle({
      format: 'markdown',
      intake: VALID_COMPLAINT_INTAKE,
      evaluation: evalResult,
      checkedItemIds: ['chk_reg_cert'],
      citedSources: evalResult.matchingSources,
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(mdExport.content).toContain('NOT SUBMITTED');
    expect(mdExport.content).toContain('Last Checked:');

    const jsonExport = exportComplaintChecklistBundle({
      format: 'json',
      intake: VALID_COMPLAINT_INTAKE,
      evaluation: evalResult,
      checkedItemIds: ['chk_reg_cert'],
      citedSources: evalResult.matchingSources,
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    const parsedJson = JSON.parse(jsonExport.content);
    expect(parsedJson.officialSubmissionOccurred).toBe(false);
    expect(parsedJson.registrationRequired).toBe(false);
    expect(parsedJson.citations.length).toBeGreaterThan(0);

    const migrated = migrateCooperativeHousingState(LEGACY_V0_STORAGE_STATE);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.migratedFrom).toBe('chs-coop-housing/v0');
    expect(migrated.summaryDraft).toBe('Legacy v0 draft text');

    const rolledBack = rollbackCooperativeHousingState(migrated);
    expect(rolledBack.schemaVersion).toBe('chs-coop-housing/v0');
    expect(rolledBack.summaryDraft).toBe('Legacy v0 draft text');
  });

  it('rejects invalid society record shapes cleanly', () => {
    const invalid = validateSocietyRecord({ regNo: '!!', societyName: 'A', recordType: 'bad', title: 'x', recordDate: '2099-01-01', summary: 'short' }, DEFAULT_REFERENCE_DATE);
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('covers all 5 audit guide tiers with zero PII in committed records and keeps tiers separate (#6128)', () => {
    const tiers = new Set(AUDIT_GUIDE_RECORDS.map((r) => r.jurisdictionTier));
    for (const expected of AUDIT_JURISDICTION_TIERS.map((t) => t.id)) {
      expect(tiers.has(expected)).toBe(true);
    }

    for (const rec of AUDIT_GUIDE_RECORDS) {
      expect(hasForbiddenCooperativePII(rec), rec.id).toBe(false);
      expect(rec.issuingAuthority).toBeTruthy();
      expect(rec.jurisdiction).toBeTruthy();
    }

    const muniOnly = filterAuditGuideByJurisdiction(
      AUDIT_GUIDE_RECORDS,
      { tierFilter: 'municipal', stateKey: 'maharashtra' },
      DEFAULT_REFERENCE_DATE
    );
    expect(muniOnly.records.length).toBe(1);
    expect(muniOnly.records[0].jurisdictionTier).toBe('municipal');
    expect(muniOnly.groupedByTier.national.length).toBe(0);
    expect(muniOnly.groupedByTier.state.length).toBe(0);
  });

  it('flags superseded, conflicting, incomplete, unavailable, stale, and invalid/duplicate audit records (#6128)', () => {
    const superseded = evaluateAuditGuideStatus(
      AUDIT_GUIDE_RECORDS.find((r) => r.id === 'aud-nat-mscs-2002-v1'),
      DEFAULT_REFERENCE_DATE
    );
    expect(superseded.isSuperseded).toBe(true);
    expect(superseded.requiresReview).toBe(true);

    const conflicting = evaluateAuditGuideStatus(
      AUDIT_GUIDE_RECORDS.find((r) => r.id === 'aud-state-mh-copyfee-conflict'),
      DEFAULT_REFERENCE_DATE
    );
    expect(conflicting.isConflicting).toBe(true);

    const stale = evaluateAuditGuideStatus(
      AUDIT_GUIDE_RECORDS.find((r) => r.id === 'aud-state-up-stale-circular'),
      DEFAULT_REFERENCE_DATE
    );
    expect(stale.isStale).toBe(true);

    const incompleteUnavailable = evaluateAuditGuideStatus(
      AUDIT_GUIDE_RECORDS.find((r) => r.id === 'aud-agency-panel-auditor-incomplete'),
      DEFAULT_REFERENCE_DATE
    );
    expect(incompleteUnavailable.isIncomplete).toBe(true);
    expect(incompleteUnavailable.isUnavailable).toBe(true);

    const bad = validateAuditGuideRecord(
      {
        title: 'Bad',
        issuingAuthority: 'Test',
        jurisdictionTier: 'invalid_tier',
        jurisdiction: 'Maharashtra',
        sourceUrl: 'http://insecure.example.com',
        publicationDate: '2026-12-20',
        effectiveDate: '2026-12-20',
        lastVerifiedAt: '2026-12-01',
        availabilityStatus: AUDIT_AVAILABILITY_STATUS.AVAILABLE,
        verificationStatus: AUDIT_VERIFICATION_STATUS.VERIFIED,
      },
      DEFAULT_REFERENCE_DATE
    );
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const dupes = detectDuplicateAuditGuideRecords([
      AUDIT_GUIDE_RECORDS[0],
      { ...AUDIT_GUIDE_RECORDS[0], id: 'aud-dup-copy' },
    ]);
    expect(dupes.length).toBe(1);
    expect(dupes[0].duplicateId).toBe('aud-dup-copy');
  });

  it('redacts sensitive values, separates user-entered notes from official sources, and builds printable summary (#6128)', () => {
    const redacted = redactSensitiveAuditText(
      'otp=123456 password: secret Aadhaar 2345 6789 0123 PAN ABCDE1234F phone +91 9820112233 email a@b.org IFSC SBIN0001234 acct 1234567890123'
    );
    expect(redacted).not.toContain('123456');
    expect(redacted).not.toContain('secret');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9820112233');
    expect(redacted).not.toContain('a@b.org');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('1234567890123');

    const journey = evaluateAuditMemberJourney({
      stateKey: 'maharashtra',
      completedStepIds: ['step_identify_jurisdiction', 'step_check_latest_audit'],
      checkedEvidence: ['step_identify_jurisdiction:req:0', 'step_check_latest_audit:opt:0'],
      userEntries: [
        { id: 'n1', date: '2026-12-10', note: 'Called desk +91 9820112233 regarding Form O' },
      ],
      asOfDate: DEFAULT_REFERENCE_DATE,
    });
    expect(journey.progressPercent).toBe(40);
    expect(journey.requiredEvidence.completed).toBe(1);
    expect(journey.optionalEvidence.completed).toBe(1);
    expect(journey.nextStep.id).toBe('step_written_member_request');
    expect(journey.userEntries[0].officialConfirmed).toBe(false);
    expect(journey.userEntries[0].sourceKind).toBe('user_entered');
    expect(journey.userEntries[0].note).not.toContain('9820112233');

    const summary = buildAuditGuidePrintableSummary({ journey, asOfDate: DEFAULT_REFERENCE_DATE });
    expect(summary).toContain('USER-ENTERED — NOT OFFICIALLY CONFIRMED');
    expect(summary).toContain('NOT fabricated here');
    expect(summary).not.toContain('9820112233');
  });

  it('enforces reviewer RBAC, preserves amendment history on supersede, and chains audit history (#6128)', () => {
    const registry = createAuditGuideRegistry({ enforceClientPermission: true });
    const citizen = { id: 'cit-1', role: 'citizen' };
    const admin = { id: 'adm-1', role: 'admin' };

    expect(() =>
      registry.addReviewerNote(citizen, 'aud-state-mh-mcs-sec81-82', 'Citizen trying to review')
    ).toThrow(/Not allowed/i);

    const noted = registry.addReviewerNote(
      admin,
      'aud-state-up-stale-circular',
      'Re-check requested with contact 9820112233',
      AUDIT_VERIFICATION_STATUS.STALE
    );
    expect(noted.note.note).not.toContain('9820112233');
    expect(noted.record.reviewerNotes.length).toBe(1);

    const superseded = registry.supersedeRecord(
      admin,
      'aud-state-dl-dcs-2003',
      {
        ruleCode: 'DL-DCS-CGHS-AUDIT',
        version: '2.0',
        title: 'Delhi CGHS Audit Rules (Updated Edition)',
        issuingAuthority: 'Registrar of Cooperative Societies (RCS), Govt. of NCT of Delhi',
        jurisdictionTier: 'state',
        jurisdiction: 'Delhi',
        stateKey: 'delhi',
        sourceUrl: 'https://rcs.delhigovt.nic.in/',
        publicationDate: '2026-10-01',
        effectiveDate: '2026-10-01',
        lastVerifiedAt: '2026-12-15',
        reviewIntervalDays: 90,
        verificationStatus: AUDIT_VERIFICATION_STATUS.VERIFIED,
        availabilityStatus: AUDIT_AVAILABILITY_STATUS.AVAILABLE,
        summary: 'Updated Delhi CGHS audit rule edition preserving earlier amendment trail.',
      },
      DEFAULT_REFERENCE_DATE
    );
    expect(superseded.supersededRecord.verificationStatus).toBe(AUDIT_VERIFICATION_STATUS.SUPERSEDED);
    expect(superseded.supersededRecord.supersededBy).toBe(superseded.newRecord.id);
    expect(superseded.newRecord.amendmentHistory.length).toBeGreaterThanOrEqual(2);

    const history = registry.getChangeHistory(admin);
    expect(history.length).toBe(3);
    expect(history[1].prevHash).toBe(history[0].entryHash);
    expect(history[2].prevHash).toBe(history[1].entryHash);

    expect(() =>
      registry.addRecord(
        { ...superseded.newRecord, id: 'dup-check-id' },
        admin,
        DEFAULT_REFERENCE_DATE
      )
    ).toThrow(/Duplicate audit guide record/i);

    // Non-destructive migration preserves auditGuide draft state and redacts user entries
    const migrated = migrateCooperativeHousingState({
      ...LEGACY_V0_STORAGE_STATE,
      auditGuide: {
        stateKey: 'delhi',
        tierFilter: 'state',
        completedStepIds: ['step_identify_jurisdiction'],
        checkedEvidence: ['step_identify_jurisdiction:req:0'],
        userEntries: [{ id: 'u1', date: '2026-12-01', note: 'OTP 998877 sent' }],
      },
    });
    expect(migrated.auditGuide.stateKey).toBe('delhi');
    expect(migrated.auditGuide.userEntries[0].note).not.toContain('998877');
    expect(migrated.auditGuide.userEntries[0].officialConfirmed).toBe(false);
  });
});
