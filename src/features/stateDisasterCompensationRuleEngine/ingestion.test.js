import { describe, expect, it } from 'vitest';
import { createInitialDataset, createSampleIngestionBatch } from './dataset.js';
import {
  diffRuleVersions,
  evaluateRuleHealth,
  runIngestionBatch,
} from './ingestion.js';
import { ROLES } from './privacy.js';
import { CATALOG_REFERENCE_DATE, HEALTH_STATES } from './schemas.js';

describe('ingestion pipeline & source health (#5625)', () => {
  it('blocks non-editor roles from executing ingestion batches', () => {
    const ds = createInitialDataset();
    expect(() =>
      runIngestionBatch(ds, createSampleIngestionBatch(ds), { role: ROLES.PUBLIC_VIEWER }),
    ).toThrow(/Permission denied/);
    expect(() =>
      runIngestionBatch(ds, createSampleIngestionBatch(ds), { role: ROLES.EDITORIAL_REVIEWER }),
    ).toThrow(/Permission denied/);
  });

  it('accepts new orders, supersedes updates with archivedHistory, skips duplicates, and rejects collisions/invalid/PII', () => {
    const ds = createInitialDataset();
    const batch = createSampleIngestionBatch(ds);
    const report = runIngestionBatch(ds, batch, {
      role: ROLES.REGISTRY_EDITOR,
      referenceDate: CATALOG_REFERENCE_DATE,
    });

    expect(report.counts).toEqual({
      accepted: 1,
      superseded: 1,
      duplicatesSkipped: 1,
      rejected: 3,
    });

    const codes = report.outcomes.map((o) => o.code);
    expect(codes).toContain('accepted_new');
    expect(codes).toContain('superseded_updated');
    expect(codes).toContain('duplicate_identical_hash');
    expect(codes).toContain('immutable_version_collision');
    expect(codes).toContain('validation_failed');

    const updatedUp = report.dataset.ruleVersions.find(
      (r) => r.logicalSeriesId === 'series-rule-up-crop',
    );
    expect(updatedUp.provenance.documentVersion).toBe('1.1.0');
    expect(updatedUp.archivedHistory).toHaveLength(1);
    expect(updatedUp.archivedHistory[0].provenance.documentVersion).toBe('1.0.0');
    expect(updatedUp.provenance.previousContentHash).toBe(
      updatedUp.archivedHistory[0].provenance.contentHash,
    );

    const diffs = diffRuleVersions(updatedUp.archivedHistory[0], updatedUp);
    expect(diffs.some((d) => d.field === 'evidenceRequirements')).toBe(true);
    expect(diffs.some((d) => d.field === 'provenance.documentVersion')).toBe(true);
  });

  it('rejects version regression and natural-key collisions and boundary mismatches', () => {
    const ds = createInitialDataset();
    const odRule = ds.ruleVersions.find((r) => r.id === 'rule-od-cyclone-v1-1');

    const regression = {
      ...structuredClone(odRule),
      id: 'rule-od-regression',
      provenance: {
        ...odRule.provenance,
        documentVersion: '0.9.0',
        checksum: '',
      },
    };
    const collision = {
      ...structuredClone(odRule),
      id: 'rule-od-collision',
      logicalSeriesId: 'series-different-collision',
      provenance: {
        ...odRule.provenance,
        checksum: '',
      },
    };
    const boundaryMismatch = {
      ...structuredClone(odRule),
      id: 'rule-od-wrong-jur',
      logicalSeriesId: 'series-wrong-jur',
      ruleCode: 'OD-WRONG-JUR',
      jurisdictionId: 'jur-in-up',
      provenance: {
        ...odRule.provenance,
        checksum: '',
      },
    };

    const report = runIngestionBatch(ds, [regression, collision, boundaryMismatch], {
      role: ROLES.REGISTRY_EDITOR,
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(report.counts.rejected).toBe(3);
    expect(report.outcomes[0].code).toBe('version_regression');
    expect(report.outcomes[1].code).toBe('natural_key_collision');
    expect(report.outcomes[2].reasons.some((r) => r.includes('outside'))).toBe(true);
  });

  it('reports all six explicit source-health states in strict priority order', () => {
    const ds = createInitialDataset();
    const healthOf = (id, refDate = CATALOG_REFERENCE_DATE) =>
      evaluateRuleHealth(
        ds.ruleVersions.find((r) => r.id === id),
        ds,
        { referenceDate: refDate },
      );

    expect(healthOf('rule-mha-housing-v2-1').healthState).toBe(HEALTH_STATES.HEALTHY);
    expect(healthOf('rule-up-crop-v1').healthState).toBe(HEALTH_STATES.REVIEW_DUE_SOON);
    expect(healthOf('rule-as-flood-v1').healthState).toBe(HEALTH_STATES.STALE);
    expect(healthOf('rule-od-puri-7day').healthState).toBe(HEALTH_STATES.CONFLICTING);
    expect(healthOf('rule-od-puri-15day').healthState).toBe(HEALTH_STATES.CONFLICTING);
    expect(healthOf('rule-kl-landslide-v1').healthState).toBe(HEALTH_STATES.UNAVAILABLE);
    expect(healthOf('rule-missing-prov-demo').healthState).toBe(HEALTH_STATES.MISSING_PROVENANCE);

    // Negative clock skew surfaces review_due_soon rather than healthy
    expect(healthOf('rule-od-cyclone-v1-1', '2026-12-01').healthState).toBe(
      HEALTH_STATES.REVIEW_DUE_SOON,
    );
  });
});
