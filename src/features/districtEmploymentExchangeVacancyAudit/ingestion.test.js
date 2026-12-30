import { describe, it, expect } from 'vitest';
import { createInitialDataset, REFERENCE_DATE } from './catalog.js';
import {
  computeContentFingerprint,
  detectConflicts,
  evaluateSourceHealth,
  ingestBatch,
  validateSourceRecord,
} from './ingestion.js';

describe('districtEmploymentExchangeVacancyAudit ingestion & health (#5617)', () => {
  it('validates official records, rejects PII/community/cross-district violations, and migrates 0.9.0', () => {
    const dataset = createInitialDataset();
    const authoritiesById = new Map(dataset.authorities.map((a) => [a.id, a]));
    const jurisdictionsById = new Map(dataset.jurisdictions.map((j) => [j.id, j]));

    // Cross-district mismatch
    const crossDistrict = validateSourceRecord(
      {
        id: 'doc-cross-1',
        entityType: 'document',
        schemaVersion: '1.0.0',
        dataLayer: 'official',
        logicalSeriesId: 'cross-1',
        programmeId: 'prog-lko-technician-2026',
        title: 'Cross District Notice',
        stageType: 'corrigendum',
        authorityId: 'auth-mh-pune-exchange',
        jurisdictionId: 'jur-up-lucknow',
        statusId: 'stat-extended-lko',
        effectivePeriod: { startAt: '2026-10-01', endAt: '2026-10-20' },
        summary: 'Pune authority attempting to publish for Lucknow.',
        provenance: {
          sourceName: 'Mahaswayam',
          sourceUrl: 'https://rojgar.mahaswayam.gov.in/',
          issuerAuthorityId: 'auth-mh-pune-exchange',
          publishedAt: '2026-10-01',
          retrievedAt: '2026-10-02T10:00:00Z',
          reviewedAt: '2026-10-02',
          documentVersion: '1.0.0',
          checksumStatus: 'unavailable',
        },
      },
      { authoritiesById, jurisdictionsById },
    );
    expect(crossDistrict.ok).toBe(false);
    expect(crossDistrict.errors.join(' ')).toContain('Jurisdiction boundary violation');

    // Community record blocked from official ingestion
    const communityLeak = validateSourceRecord(
      {
        id: 'doc-comm-1',
        entityType: 'document',
        schemaVersion: '1.0.0',
        dataLayer: 'community_submitted',
        logicalSeriesId: 'comm-1',
        programmeId: 'prog-lko-technician-2026',
        title: 'Unverified tip',
        stageType: 'corrigendum',
        authorityId: 'auth-up-lko-exchange',
        jurisdictionId: 'jur-up-lucknow',
        statusId: 'stat-extended-lko',
        effectivePeriod: { startAt: '2026-10-01', endAt: '2026-10-20' },
        summary: 'Should not enter official store.',
        provenance: {
          sourceName: 'Sewayojan',
          sourceUrl: 'https://sewayojan.up.nic.in/',
          issuerAuthorityId: 'auth-up-lko-exchange',
          publishedAt: '2026-10-01',
          retrievedAt: '2026-10-02T10:00:00Z',
          reviewedAt: '2026-10-02',
          documentVersion: '1.0.0',
          checksumStatus: 'unavailable',
        },
      },
      { authoritiesById, jurisdictionsById },
    );
    expect(communityLeak.ok).toBe(false);
    expect(communityLeak.errors.join(' ')).toContain('Community-submitted');

    // Embedded PII inside free text rejected
    const piiText = validateSourceRecord({
      id: 'doc-pii-text',
      entityType: 'document',
      schemaVersion: '1.0.0',
      dataLayer: 'official',
      logicalSeriesId: 'pii-1',
      programmeId: 'prog-lko-technician-2026',
      title: 'Notice',
      stageType: 'selection_notice',
      authorityId: 'auth-up-lko-exchange',
      jurisdictionId: 'jur-up-lucknow',
      statusId: 'stat-selection-lko',
      effectivePeriod: { startAt: '2026-12-01', endAt: '2026-12-10' },
      summary: 'Contact applicant at candidate@example.org for status.',
      provenance: {
        sourceName: 'Sewayojan',
        sourceUrl: 'https://sewayojan.up.nic.in/',
        issuerAuthorityId: 'auth-up-lko-exchange',
        publishedAt: '2026-12-01',
        retrievedAt: '2026-12-02T10:00:00Z',
        reviewedAt: '2026-12-02',
        documentVersion: '1.0.0',
        checksumStatus: 'unavailable',
      },
    });
    expect(piiText.ok).toBe(false);
    expect(piiText.errors.join(' ')).toContain('Potential personal or sensitive content');

    // Date ordering invalid
    const badDates = validateSourceRecord({
      id: 'doc-bad-dates',
      entityType: 'document',
      schemaVersion: '1.0.0',
      dataLayer: 'official',
      logicalSeriesId: 'bad-dates',
      programmeId: 'prog-lko-technician-2026',
      title: 'Bad Dates Notice',
      stageType: 'corrigendum',
      authorityId: 'auth-up-lko-exchange',
      jurisdictionId: 'jur-up-lucknow',
      statusId: 'stat-extended-lko',
      effectivePeriod: { startAt: '2026-12-10', endAt: '2026-12-01' },
      summary: 'End before start.',
      provenance: {
        sourceName: 'Sewayojan',
        sourceUrl: 'https://sewayojan.up.nic.in/',
        issuerAuthorityId: 'auth-up-lko-exchange',
        publishedAt: '2026-12-10',
        retrievedAt: '2026-12-01T00:00:00Z',
        reviewedAt: '2026-12-10',
        documentVersion: '1.0.0',
        checksumStatus: 'unavailable',
      },
    });
    expect(badDates.ok).toBe(false);
    expect(badDates.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('deduplicates identical records, rejects mutated same-version payloads, and archives superseded versions', () => {
    const dataset = createInitialDataset();
    const existingDeadlineDoc = dataset.documents.find((d) => d.id === 'doc-lko-004-deadline');

    // 1. Exact duplicate skipped
    const dupRun = ingestBatch([existingDeadlineDoc], dataset);
    expect(dupRun.summary.skippedDuplicatesCount).toBe(1);
    expect(dupRun.summary.acceptedCount).toBe(0);

    // 2. Mutated payload reusing same semver version rejected
    const mutatedSameVersion = {
      ...existingDeadlineDoc,
      summary: 'Silently altered summary without bumping version.',
    };
    expect(computeContentFingerprint(mutatedSameVersion)).not.toBe(
      computeContentFingerprint(existingDeadlineDoc),
    );
    const mutRun = ingestBatch([mutatedSameVersion], dataset);
    expect(mutRun.summary.rejectedCount).toBe(1);
    expect(mutRun.rejected[0].errors[0]).toContain('VERSION_MUTATION_CONFLICT');

    // 3. Higher semver supersedes and preserves prior snapshot in archivedHistory
    const newerVersion = {
      ...existingDeadlineDoc,
      id: 'doc-lko-004-deadline-r2',
      summary: 'Official revised deadline note.',
      effectivePeriod: {
        ...existingDeadlineDoc.effectivePeriod,
        endAt: '2026-12-05',
      },
      provenance: {
        ...existingDeadlineDoc.provenance,
        documentVersion: '1.4.0',
        publishedAt: '2026-11-28',
        retrievedAt: '2026-11-29T09:00:00Z',
        reviewedAt: '2026-12-23',
      },
    };
    const supRun = ingestBatch([newerVersion], dataset);
    expect(supRun.summary.supersededCount).toBe(1);
    const updated = supRun.nextState.documents.find((d) => d.id === 'doc-lko-004-deadline-r2');
    expect(updated.provenance.supersedesDocumentId).toBe('doc-lko-004-deadline');
    expect(updated.archivedHistory).toHaveLength(1);
    expect(updated.archivedHistory[0].id).toBe('doc-lko-004-deadline');
    expect(updated.archivedHistory[0].provenance.supersededBy).toBe('doc-lko-004-deadline-r2');
    expect(updated.archivedHistory[0].provenance.retrievalStatus).toBe('archived');
  });

  it('evaluates source health priority order and detects conflicts accurately', () => {
    const dataset = createInitialDataset();
    const statusesById = new Map(dataset.statuses.map((s) => [s.id, s]));

    // Conflicts detected on Pune workshop
    const conflicts = detectConflicts(dataset.documents, statusesById);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts.some((c) => c.programmeId === 'prog-pune-workshop-2026')).toBe(true);

    // Priority: missing_provenance
    expect(evaluateSourceHealth({ provenance: {} }, { referenceDate: REFERENCE_DATE }).status).toBe(
      'missing_provenance',
    );

    // Priority: conflicting beats stale/unavailable
    expect(
      evaluateSourceHealth(
        {
          provenance: {
            sourceName: 'S',
            issuerAuthorityId: 'A',
            sourceUrl: 'https://sewayojan.up.nic.in/',
            publishedAt: '2025-01-01',
            retrievedAt: '2025-01-02T00:00:00Z',
            reviewedAt: '2025-01-02',
            documentVersion: '1.0.0',
            retrievalStatus: 'unavailable',
          },
        },
        { referenceDate: REFERENCE_DATE, hasConflict: true },
      ).status,
    ).toBe('conflicting');

    // Unavailable
    const chnDoc = dataset.documents.find((d) => d.id === 'doc-chn-001-unavail');
    expect(evaluateSourceHealth(chnDoc, { referenceDate: REFERENCE_DATE }).status).toBe(
      'unavailable',
    );

    // Stale (>120 days) without conflict
    const staleDoc = dataset.documents.find((d) => d.id === 'doc-pune-stale-001');
    expect(evaluateSourceHealth(staleDoc, { referenceDate: REFERENCE_DATE }).status).toBe('stale');

    // Conflicting + stale document prioritizes conflicting
    const puneDoc = dataset.documents.find((d) => d.id === 'doc-pune-001-notice');
    expect(evaluateSourceHealth(puneDoc, { referenceDate: REFERENCE_DATE }).status).toBe(
      'conflicting',
    );
    expect(
      evaluateSourceHealth({ ...puneDoc, conflictsWith: [] }, { referenceDate: REFERENCE_DATE })
        .status,
    ).toBe('stale');

    // Review due soon (91-120 days)
    const deskDoc = dataset.documents.find((d) => d.id === 'doc-lko-desk-001');
    expect(evaluateSourceHealth(deskDoc, { referenceDate: REFERENCE_DATE }).status).toBe(
      'review_due_soon',
    );

    // Healthy
    const lkoCorr = dataset.documents.find((d) => d.id === 'doc-lko-003-corr');
    expect(evaluateSourceHealth(lkoCorr, { referenceDate: REFERENCE_DATE }).status).toBe('healthy');
  });
});
