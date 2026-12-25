import { describe, expect, it } from 'vitest';
import { createInitialRegistryState } from './catalog.js';
import {
  createCorrectionSubmission,
  deduplicateRecords,
  detectServiceConflicts,
  ingestValidatedBatch,
  runSourceHealthChecks,
  transitionCorrectionStatus,
  validateIngestionBatch,
} from './ingestion.js';
import { ROLES, isOfficialGovUrl } from './privacy.js';
import {
  CORRECTION_STATUSES,
  DATA_LAYERS,
  ENTITY_TYPES,
  HEALTH_STATES,
  LEGAL_FORCE_TYPES,
  RECORD_STATUS_CODES,
  SCHEMA_VERSION,
  validateEntityRecord,
} from './schemas.js';

describe('stateServiceCharterPortal schemas, ingestion & health (#5646)', () => {
  it('validates every seed record across all 6 versioned entity schemas', () => {
    const state = createInitialRegistryState();
    const allEntities = [
      ...state.authorities,
      ...state.locations,
      ...state.projects,
      ...state.documents,
      ...state.services,
      ...state.statuses,
    ];

    expect(allEntities.length).toBeGreaterThan(20);
    for (const record of allEntities) {
      const result = validateEntityRecord(record, { isOfficialUrlFn: isOfficialGovUrl });
      expect(result, `Validation failed for ${record.id}: ${result.errors.join(', ')}`).toEqual({
        valid: true,
        errors: [],
      });
    }
  });

  it('rejects records with inferred compliance scores, bad URLs, uploads, or public_submission layer', () => {
    const base = createInitialRegistryState().services[1];
    const scored = { ...base, id: 'svc-scored', complianceScore: 95 };
    const badUrl = {
      ...base,
      id: 'svc-bad-url',
      provenance: { ...base.provenance, sourceUrl: 'https://unofficial.example.com/order' },
    };
    const withUpload = { ...base, id: 'svc-upload', fileBase64: 'YWJj' };
    const wrongLayer = { ...base, id: 'svc-pub', dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION };

    const { validRecords, rejectedRecords } = validateIngestionBatch([
      scored,
      badUrl,
      withUpload,
      wrongLayer,
    ]);

    expect(validRecords).toHaveLength(0);
    expect(rejectedRecords).toHaveLength(4);
    expect(rejectedRecords[0].errors.join(' ')).toMatch(/complianceScore/i);
    expect(rejectedRecords[1].errors.join(' ')).toMatch(/official government/i);
    expect(rejectedRecords[2].errors.join(' ')).toMatch(/upload\/credential/i);
    expect(rejectedRecords[3].errors.join(' ')).toMatch(/correction queue/i);
  });

  it('deduplicates exact re-imports and accepts newer revisions while preserving history', () => {
    const state = createInitialRegistryState();
    const existingV2 = state.services.find((s) => s.id === 'svc-mh-income-v2');
    const duplicateWithDifferentId = { ...existingV2, id: 'svc-mh-income-v2-copy' };
    const validV3 = {
      ...existingV2,
      id: 'svc-mh-income-v3',
      documentVersion: '3.0.0',
      effectiveDate: '2026-12-01',
      timelineDays: 7,
      supersedesId: 'svc-mh-income-v2',
      provenance: {
        ...existingV2.provenance,
        documentVersion: '3.0.0',
        publishedAt: '2026-11-20',
        retrievedAt: '2026-12-22T09:00:00Z',
        reviewedAt: '2026-12-22',
      },
    };

    const dedupe = deduplicateRecords(state.services, [existingV2, duplicateWithDifferentId, validV3]);
    expect(dedupe.duplicates).toHaveLength(2);
    expect(dedupe.accepted).toHaveLength(1);
    expect(dedupe.revisionCandidates).toHaveLength(1);

    // Public viewer is blocked from ingesting
    expect(() =>
      ingestValidatedBatch(state, [validV3], { actorRole: ROLES.PUBLIC_VIEWER }),
    ).toThrow(/Access denied/);

    // Editor can ingest and preserve historical v1/v2 versions
    const { nextState, report } = ingestValidatedBatch(
      state,
      [existingV2, validV3],
      { actorRole: ROLES.EDITOR, supersedePriorActive: true },
    );
    expect(report.acceptedCount).toBe(1);
    expect(report.duplicateCount).toBe(1);
    expect(nextState.services.find((s) => s.id === 'svc-mh-income-v1')).toBeTruthy();
    expect(nextState.services.find((s) => s.id === 'svc-mh-income-v2').statusCode).toBe(
      RECORD_STATUS_CODES.SUPERSEDED,
    );
    expect(nextState.services.find((s) => s.id === 'svc-mh-income-v3').statusCode).toBe(
      RECORD_STATUS_CODES.ACTIVE,
    );
  });

  it('distinguishes healthy, stale, conflicting, unavailable, and missing provenance documents', () => {
    const state = createInitialRegistryState();
    const docMissingProv = {
      id: 'doc-missing-prov',
      entityType: ENTITY_TYPES.DOCUMENT,
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      referenceNumber: 'MISSING/01',
      title: 'Missing Provenance Doc',
      availability: 'available',
      statusCode: RECORD_STATUS_CODES.ACTIVE,
      sourceUrl: 'https://example.com/not-gov',
      provenance: {},
    };

    const health = runSourceHealthChecks([...state.documents, docMissingProv], {
      referenceDate: '2026-12-25',
    });

    expect(health.summaryCounts.stale).toBeGreaterThanOrEqual(1);
    expect(health.summaryCounts.conflicting).toBeGreaterThanOrEqual(2);
    expect(health.summaryCounts.unavailable).toBe(1);
    expect(health.summaryCounts.missingProvenance).toBe(1);
    expect(health.checks.find((c) => c.documentId === 'doc-dl-charter-2025').healthState).toBe(
      HEALTH_STATES.STALE,
    );
    expect(health.checks.find((c) => c.documentId === 'doc-up-rev-unavailable').healthState).toBe(
      HEALTH_STATES.UNAVAILABLE,
    );
    expect(health.checks.find((c) => c.documentId === 'doc-missing-prov').healthState).toBe(
      HEALTH_STATES.MISSING_PROVENANCE,
    );

    const conflicts = detectServiceConflicts(state.services);
    expect(conflicts.some((c) => c.seriesId === 'series-ka-vital-extract')).toBe(true);
  });

  it('redacts public correction submissions and enforces editorial transition boundaries', () => {
    const blocked = createCorrectionSubmission({
      targetId: 'svc-dl-domicile-v1',
      summary: 'Uploading my receipt file for verification',
      uploadedFile: 'binary-blob',
    });
    expect(blocked.ok).toBe(false);

    const badUrl = createCorrectionSubmission({
      targetId: 'svc-dl-domicile-v1',
      summary: 'Delhi portal changed the notice text last month.',
      citedOfficialUrl: 'https://random-blog.example.com/notice',
    });
    expect(badUrl.ok).toBe(false);

    const created = createCorrectionSubmission({
      targetId: 'svc-dl-domicile-v1',
      issueType: 'stale_record',
      summary: 'Delhi order updated; contact me at citizen@example.com or 9876543210.',
      citedOfficialUrl: 'https://edistrict.delhigovt.nic.in/',
      citedReferenceNumber: 'DL/REV/2026/09',
    });
    expect(created.ok).toBe(true);
    expect(created.submission.dataLayer).toBe(DATA_LAYERS.PUBLIC_SUBMISSION);
    expect(created.submission.piiRedacted).toBe(true);
    expect(created.submission.summary).not.toContain('citizen@example.com');
    expect(created.submission.summary).not.toContain('9876543210');

    // Public viewer cannot triage
    expect(() =>
      transitionCorrectionStatus(created.submission, CORRECTION_STATUSES.UNDER_REVIEW, {
        actorRole: ROLES.PUBLIC_VIEWER,
      }),
    ).toThrow(/Access denied/);

    // Reviewer can triage and verify, cannot publish
    const reviewing = transitionCorrectionStatus(
      created.submission,
      CORRECTION_STATUSES.UNDER_REVIEW,
      { actorRole: ROLES.REVIEWER, note: 'Checked gazette index.' },
    );
    const verified = transitionCorrectionStatus(
      reviewing,
      CORRECTION_STATUSES.VERIFIED_FOR_DRAFT,
      { actorRole: ROLES.REVIEWER, note: 'Matches .nic.in order.' },
    );
    expect(() =>
      transitionCorrectionStatus(verified, CORRECTION_STATUSES.PUBLISHED_TO_OVERLAY, {
        actorRole: ROLES.REVIEWER,
      }),
    ).toThrow(/Access denied/);

    // Editor can publish verified correction to overlay
    const published = transitionCorrectionStatus(
      verified,
      CORRECTION_STATUSES.PUBLISHED_TO_OVERLAY,
      { actorRole: ROLES.EDITOR, note: 'Published to derived overlay.' },
    );
    expect(published.status).toBe(CORRECTION_STATUSES.PUBLISHED_TO_OVERLAY);
    expect(published.auditTrail).toHaveLength(4);
    expect(LEGAL_FORCE_TYPES.STATUTORY_RTPS_GUARANTEE).toBeTruthy();
  });
});
