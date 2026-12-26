import { describe, expect, it } from 'vitest';
import {
  classifySourceHealth,
  detectCrossSourceConflicts,
  ingestRecordsBatch,
  validateRecord,
} from './ingestion.js';
import { SEED_DOCUMENTS, SEED_PROJECTS, REFERENCE_AUDIT_DATE } from './catalog.js';

describe('vocationalEquipmentTracker/ingestion', () => {
  it('validates official seed projects cleanly', () => {
    for (const proj of SEED_PROJECTS) {
      const res = validateRecord(proj);
      expect(res.valid, `${proj.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects non-government URLs, bad timestamp ordering, learner PII, and accreditation keys', () => {
    const base = SEED_PROJECTS[0];

    const badUrl = validateRecord({
      ...base,
      provenance: { ...base.provenance, sourceUrl: 'https://unofficial-blog.example/post' },
    });
    expect(badUrl.valid).toBe(false);
    expect(badUrl.errors.some((e) => e.includes('.gov.in'))).toBe(true);

    const badOrder = validateRecord({
      ...base,
      provenance: {
        ...base.provenance,
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-01T00:00:00Z',
      },
    });
    expect(badOrder.valid).toBe(false);
    expect(badOrder.errors.some((e) => e.includes('retrievedAt cannot precede'))).toBe(true);

    const withPii = validateRecord({ ...base, rollNumber: 'ITI-2026-001' });
    expect(withPii.valid).toBe(false);
    expect(withPii.errors.some((e) => e.includes('learner personal data'))).toBe(true);

    const withAccred = validateRecord({ ...base, accreditationStatus: 'certified' });
    expect(withAccred.valid).toBe(false);
    expect(withAccred.errors.some((e) => e.includes('Out-of-scope'))).toBe(true);
  });

  it('deduplicates exact repeats while preserving history on revision updates', () => {
    const existing = [SEED_PROJECTS[0]];
    const exactDup = { ...SEED_PROJECTS[0] };
    const updated = {
      ...SEED_PROJECTS[0],
      recordRevision: '1.2.0',
      nextMaintenanceDate: '2027-05-15',
      provenance: {
        ...SEED_PROJECTS[0].provenance,
        documentVersion: '1.2.0',
        reviewedAt: '2026-12-20',
        retrievedAt: '2026-12-20T09:00:00Z',
      },
    };
    const invalid = { id: 'broken', entityType: 'project', schemaVersion: '1.0.0' };

    const result = ingestRecordsBatch([exactDup, updated, invalid], existing, {
      referenceDate: REFERENCE_AUDIT_DATE,
    });

    expect(result.duplicatesSkipped).toHaveLength(1);
    expect(result.accepted).toHaveLength(1);
    expect(result.versionUpdates).toEqual([
      { id: 'proj-cnc-pune-01', previousVersion: '1.1.0', nextVersion: '1.2.0' },
    ]);
    expect(result.archivedHistory['proj-cnc-pune-01']).toHaveLength(1);
    expect(result.rejected).toHaveLength(1);
  });

  it('detects cross-source conflicts on the Guindy solar package and classifies all health states', () => {
    const conflicts = detectCrossSourceConflicts(SEED_DOCUMENTS);
    expect(conflicts.some((c) => c.projectId === 'proj-solar-guindy-01' && c.field === 'operationalStatus')).toBe(true);
    expect(conflicts.some((c) => c.projectId === 'proj-solar-guindy-01' && c.field === 'commissionedQuantity')).toBe(true);
    // Pune CNC should have no conflict despite earlier installation cert claiming installed_not_commissioned
    expect(conflicts.some((c) => c.projectId === 'proj-cnc-pune-01')).toBe(false);

    const conflictIds = new Set(conflicts.map((c) => c.projectId));

    const healthy = classifySourceHealth(SEED_PROJECTS[0], {
      referenceDate: REFERENCE_AUDIT_DATE,
      documents: SEED_DOCUMENTS,
      conflictProjectIds: conflictIds,
    });
    expect(healthy.state).toBe('healthy');

    const conflicting = classifySourceHealth(
      SEED_PROJECTS.find((p) => p.id === 'proj-solar-guindy-01'),
      { referenceDate: REFERENCE_AUDIT_DATE, documents: SEED_DOCUMENTS, conflictProjectIds: conflictIds }
    );
    expect(conflicting.state).toBe('conflicting');

    const stale = classifySourceHealth(
      SEED_PROJECTS.find((p) => p.id === 'proj-weld-hubballi-01'),
      { referenceDate: REFERENCE_AUDIT_DATE, documents: SEED_DOCUMENTS, conflictProjectIds: conflictIds }
    );
    expect(stale.state).toBe('stale');

    const warning = classifySourceHealth(
      SEED_PROJECTS.find((p) => p.id === 'proj-metrology-cbe-01'),
      { referenceDate: REFERENCE_AUDIT_DATE, documents: SEED_DOCUMENTS, conflictProjectIds: conflictIds }
    );
    expect(warning.state).toBe('review_warning');

    const unavailable = classifySourceHealth(
      SEED_PROJECTS.find((p) => p.id === 'proj-hv-nsti-blr-01'),
      { referenceDate: REFERENCE_AUDIT_DATE, documents: SEED_DOCUMENTS, conflictProjectIds: conflictIds }
    );
    expect(unavailable.state).toBe('unavailable');

    const missingProv = classifySourceHealth({ id: 'x', dataLayer: 'official' });
    expect(missingProv.state).toBe('missing_provenance');
  });
});
