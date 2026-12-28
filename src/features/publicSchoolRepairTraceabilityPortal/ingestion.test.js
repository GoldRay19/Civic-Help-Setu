import { describe, expect, it } from 'vitest';
import { createInitialTraceabilityDataset } from './dataset.js';
import {
  adaptStatePortalExtract,
  assessRecordHealth,
  createCommunityObservation,
  detectDatasetConflicts,
  diffRecordVersions,
  ingestRecordsBatch,
  runSourceHealthChecks,
  transitionEditorialReviewItem,
} from './ingestion.js';
import { ROLES } from './privacy.js';
import { ENTITY_TYPES, HEALTH_STATES } from './schemas.js';

describe('ingestion: adapters, deduplication, immutable versions, jurisdiction & stale checks (#5601)', () => {
  it('adapts portal extracts with DD/MM/YYYY dates and lakhs conversion without guessing null fields', () => {
    const { record } = adaptStatePortalExtract({
      recordKind: ENTITY_TYPES.SANCTIONED_WORK,
      id: 'work-extract-1',
      school_id: 'sch-mh-wagholi-001',
      authority_id: 'auth-mh-pune-zp',
      jurisdiction_id: 'jur-mh-pune-haveli',
      sanction_order_no: 'ZP-PUN/2026/999',
      work_title: 'Laboratory workbench repair',
      amounts_in_lakhs: true,
      sanctioned_amount: 4.5,
      released_amount: null,
      source_name: 'Maharashtra Education Grants Portal',
      portal_url: 'https://education.maharashtra.gov.in/',
      published_date: '15/11/2026',
      retrieved_at: '20/12/2026',
      doc_version: '1.0.0',
    });

    expect(record.sanctionedAmountInr).toBe(450000);
    expect(record.releasedAmountInr).toBeNull();
    expect(record.provenance.publishedAt).toBe('2026-11-15');
    expect(record.provenance.lastVerifiedDate).toBe('2026-12-20');
  });

  it('rejects records crossing state/district jurisdiction boundaries or containing child/staff PII', () => {
    const dataset = createInitialTraceabilityDataset();
    // KA authority attached to MH Pune school -> jurisdiction boundary violation
    const crossStateRecord = adaptStatePortalExtract({
      recordKind: ENTITY_TYPES.SANCTIONED_WORK,
      id: 'work-cross-state',
      school_id: 'sch-mh-wagholi-001',
      authority_id: 'auth-ka-kolar-pwd',
      jurisdiction_id: 'jur-mh-pune-haveli',
      sanction_order_no: 'BAD-JUR-1',
      work_title: 'Boundary mismatch work',
      sanctioned_amount: 500000,
      source_name: 'Karnataka e-Procurement',
      portal_url: 'https://eproc.karnataka.gov.in/',
      published_date: '2026-12-01',
      retrieved_at: '2026-12-10',
    }).record;

    const piiTextRecord = adaptStatePortalExtract({
      recordKind: ENTITY_TYPES.SANCTIONED_WORK,
      id: 'work-pii-text',
      school_id: 'sch-mh-wagholi-001',
      authority_id: 'auth-mh-pune-zp',
      jurisdiction_id: 'jur-mh-pune-haveli',
      sanction_order_no: 'BAD-PII-1',
      work_title: 'Repair requested by Principal: Shri Ramesh Kulkarni',
      sanctioned_amount: 300000,
      source_name: 'Maharashtra Education Grants Portal',
      portal_url: 'https://education.maharashtra.gov.in/',
      published_date: '2026-12-01',
      retrieved_at: '2026-12-10',
    }).record;

    const res = ingestRecordsBatch(dataset, [crossStateRecord, piiTextRecord], { role: ROLES.EDITOR });
    expect(res.accepted).toHaveLength(0);
    expect(res.rejected).toHaveLength(2);
    expect(res.rejected[0].reasons.join(' ')).toContain('cross_state_authority_mismatch');
    expect(res.rejected[1].reasons.join(' ')).toContain('Personal/sensitive text detected');
  });

  it('enforces deduplication, immutable version collisions, version regressions, and archivedHistory supersession', () => {
    const dataset = createInitialTraceabilityDataset();
    const existingOdWork = dataset.sanctionedWorks.find((w) => w.id === 'work-od-athagarh-2026');

    // 1. Identical payload -> duplicate skipped
    const dupRes = ingestRecordsBatch(dataset, [existingOdWork], { role: ROLES.EDITOR });
    expect(dupRes.duplicatesSkipped).toHaveLength(1);

    // 2. Altered payload with SAME version -> immutable_version_collision
    const collisionPayload = {
      ...existingOdWork,
      sanctionedAmountInr: 1750000,
    };
    const collisionRes = ingestRecordsBatch(dataset, [collisionPayload], { role: ROLES.EDITOR });
    expect(collisionRes.rejected).toHaveLength(1);
    expect(collisionRes.rejected[0].reasons[0]).toContain('immutable_version_collision');

    // 3. Lower semver -> version_regression
    const existingMhWork = dataset.sanctionedWorks.find((w) => w.id === 'work-mh-wagholi-2025-v2');
    const regressionPayload = {
      ...existingMhWork,
      id: 'work-mh-wagholi-v1-old',
      provenance: {
        ...existingMhWork.provenance,
        documentVersion: '1.0.5',
      },
    };
    const regressionRes = ingestRecordsBatch(dataset, [regressionPayload], { role: ROLES.EDITOR });
    expect(regressionRes.rejected).toHaveLength(1);
    expect(regressionRes.rejected[0].reasons[0]).toContain('version_regression');

    // 4. Higher semver -> archives prior snapshot into archivedHistory[] & computes diffs
    const upgradedOdWork = {
      ...existingOdWork,
      id: 'work-od-athagarh-2026-v2',
      effectiveFrom: '2026-12-20',
      sanctionedAmountInr: 1625000,
      releasedAmountInr: 1200000,
      revisionReason: 'Revised ramp handrail & tactile paving sanction.',
      provenance: {
        ...existingOdWork.provenance,
        documentVersion: '1.1.0',
        lastVerifiedDate: '2026-12-22',
        retrievedAt: '2026-12-22',
      },
    };
    const upgradeRes = ingestRecordsBatch(dataset, [upgradedOdWork], { role: ROLES.EDITOR });
    expect(upgradeRes.superseded).toHaveLength(1);
    const updated = upgradeRes.dataset.sanctionedWorks.find(
      (w) => w.id === 'work-od-athagarh-2026-v2',
    );
    expect(updated.archivedHistory).toHaveLength(1);
    expect(updated.archivedHistory[0].provenance.retrievalStatus).toBe('archived');
    expect(updated.archivedHistory[0].provenance.supersededBy).toBe('work-od-athagarh-2026-v2');
    expect(updated.provenance.previousContentHash).toBe(existingOdWork.provenance.contentHash);

    const diffs = diffRecordVersions(existingOdWork, updated);
    expect(diffs.some((d) => d.field === 'sanctionedAmountInr')).toBe(true);
  });

  it('detects stale (>90d), review_due_soon (61-90d), unavailable, missing_provenance, and conflicting states', () => {
    const dataset = createInitialTraceabilityDataset();
    const health = runSourceHealthChecks(dataset, { referenceDate: '2026-12-28' });
    expect(health.counts.stale).toBeGreaterThanOrEqual(4); // UP Chinhat records verified 2026-07-10
    expect(health.counts.unavailable).toBe(1); // TN completion record
    expect(health.counts.conflicting).toBeGreaterThanOrEqual(2); // KA Samagra vs PWD

    const conflicts = detectDatasetConflicts(dataset);
    expect(conflicts.some((c) => c.schoolId === 'sch-ka-mulbagal-002')).toBe(true);

    const sample = dataset.schools[0];
    expect(
      assessRecordHealth(
        {
          ...sample,
          provenance: { ...sample.provenance, lastVerifiedDate: '2026-10-15' },
        },
        { referenceDate: '2026-12-28' },
      ).healthState,
    ).toBe(HEALTH_STATES.REVIEW_DUE_SOON);

    expect(
      assessRecordHealth(
        {
          ...sample,
          provenance: { ...sample.provenance, sourceUrl: '' },
        },
        { referenceDate: '2026-12-28' },
      ).healthState,
    ).toBe(HEALTH_STATES.MISSING_PROVENANCE);
  });

  it('redacts sensitive community observations and guards editorial queue role transitions', () => {
    const obs = createCommunityObservation({
      schoolId: 'sch-mh-wagholi-001',
      summary: 'Parent: Mrs. Kavita Joshi (+91 9876543210) noted plaster curing complete.',
      citedOfficialUrl: 'https://education.maharashtra.gov.in/',
    });
    expect(obs.verifiedOfficial).toBe(false);
    expect(obs.status).toBe('held_sensitive');
    expect(obs.summary).not.toContain('Kavita Joshi');
    expect(obs.summary).not.toContain('9876543210');

    const queue = [{ id: 'q1', status: 'queued', summary: 'Check stale record' }];
    expect(() =>
      transitionEditorialReviewItem({
        reviewItems: queue,
        itemId: 'q1',
        nextStatus: 'under_review',
        role: ROLES.PUBLIC_VIEWER,
      }),
    ).toThrow(/cannot transition/);

    const transitioned = transitionEditorialReviewItem({
      reviewItems: queue,
      itemId: 'q1',
      nextStatus: 'under_review',
      role: ROLES.REVIEWER,
      reviewerNote: 'Checking Teacher: Sunil Nair call log',
    });
    expect(transitioned.reviewItems[0].status).toBe('under_review');
    expect(transitioned.auditEntry.note).not.toContain('Sunil Nair');
  });
});
