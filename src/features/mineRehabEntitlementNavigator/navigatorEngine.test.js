import { describe, expect, it } from 'vitest';
import {
  EDITORIAL_EXPLANATIONS,
  PLAN_VERSION_COMPARISONS,
  PROJECTS,
  SOURCE_DOCUMENTS,
} from './catalog.js';
import {
  buildEditorialFollowUpQueue,
  buildPlanComparisons,
  buildPrintableChecklistPacket,
  detectJurisdictionChanges,
  evaluateDocumentFreshness,
  filterSourceDocuments,
  loadDocumentIndex,
  pairEditorialWithSources,
} from './navigatorEngine.js';

describe('mineRehabEntitlementNavigator engine (#6211)', () => {
  const baseDoc = {
    id: 'test-doc',
    status: 'current',
    availability: 'available',
    effectiveDate: '2026-01-01',
    lastVerifiedDate: '2026-06-30',
    sourceUrl: 'https://dolr.gov.in/',
  };

  it('enforces exact stale-data date boundary (180 days current vs 181 days stale)', () => {
    // 2026-06-30 + 180 days = 2026-12-27
    expect(evaluateDocumentFreshness(baseDoc, '2026-12-27', 180)).toMatchObject({
      freshness: 'current',
      ageDays: 180,
      isActionableCurrent: true,
    });
    expect(evaluateDocumentFreshness(baseDoc, '2026-12-28', 180)).toMatchObject({
      freshness: 'stale',
      ageDays: 181,
      isActionableCurrent: false,
    });
  });

  it('handles upcoming, future verification, superseded, corrected, conflicting, and unavailable docs', () => {
    expect(
      evaluateDocumentFreshness({ ...baseDoc, effectiveDate: '2027-01-01' }, '2026-12-27').freshness,
    ).toBe('upcoming');
    expect(
      evaluateDocumentFreshness({ ...baseDoc, lastVerifiedDate: '2027-01-02' }, '2026-12-27').freshness,
    ).toBe('invalid_date');
    expect(
      evaluateDocumentFreshness({ ...baseDoc, status: 'superseded', supersededBy: 'v2' }, '2026-12-27')
        .freshness,
    ).toBe('superseded');
    expect(
      evaluateDocumentFreshness({ ...baseDoc, status: 'corrected', correctsDocId: 'v1' }, '2026-12-27')
        .freshness,
    ).toBe('corrected');
    expect(
      evaluateDocumentFreshness({ ...baseDoc, status: 'conflicting' }, '2026-12-27').freshness,
    ).toBe('conflicting');
    expect(
      evaluateDocumentFreshness({ ...baseDoc, availability: 'missing' }, '2026-12-27').freshness,
    ).toBe('unavailable');
    expect(
      evaluateDocumentFreshness({ ...baseDoc, sourceUrl: 'http://insecure.gov.in/' }, '2026-12-27')
        .freshness,
    ).toBe('unavailable');
  });

  it('filters source documents by project, pathway, freshness, and free-text query', () => {
    const livelihood = filterSourceDocuments(
      SOURCE_DOCUMENTS,
      { pathway: 'livelihood' },
      { referenceDate: '2026-12-27' },
    );
    expect(livelihood.length).toBeGreaterThanOrEqual(3);

    const staleOnly = filterSourceDocuments(
      SOURCE_DOCUMENTS,
      { freshnessFilter: 'stale' },
      { referenceDate: '2026-12-27' },
    );
    expect(staleOnly.map((d) => d.id)).toContain('doc-bx-renewal-v1');

    const byClause = filterSourceDocuments(
      SOURCE_DOCUMENTS,
      { query: 'Para 2(ii)' },
      { referenceDate: '2026-12-27' },
    );
    expect(byClause.map((d) => d.id)).toEqual(['doc-kn-corrigendum']);
  });

  it('pairs editorial explanations separately from source records and validates traceability', () => {
    const paired = pairEditorialWithSources(EDITORIAL_EXPLANATIONS, SOURCE_DOCUMENTS, {
      projectId: 'proj-koyla-north',
      pathway: 'displacement',
      referenceDate: '2026-12-27',
    });
    expect(paired).toHaveLength(2);
    const corrigendum = paired.find((p) => p.editorialRecord.id === 'exp-kn-disp-corr');
    expect(corrigendum.traceabilityComplete).toBe(true);
    const missingAnnex = paired.find((p) => p.editorialRecord.id === 'exp-kn-disp-annex');
    expect(missingAnnex.traceabilityComplete).toBe(false);
    expect(missingAnnex.evaluation.freshness).toBe('unavailable');
  });

  it('detects changed authority jurisdictions across project phases', () => {
    const changes = detectJurisdictionChanges(PROJECTS[0]);
    expect(changes).toHaveLength(1);
    expect(changes[0].from).toContain('District Collector');
    expect(changes[0].to).toContain('State R&R Directorate');

    const closureChanges = detectJurisdictionChanges(PROJECTS[2]);
    expect(closureChanges).toHaveLength(1);
    expect(closureChanges[0].from).toContain('District Mineral Foundation Cell');
  });

  it('builds plan comparisons and marks missing baselines safely', () => {
    const cmps = buildPlanComparisons(PLAN_VERSION_COMPARISONS, SOURCE_DOCUMENTS, {
      projectId: 'proj-koyla-north',
    });
    expect(cmps.length).toBeGreaterThanOrEqual(3);
    expect(cmps.every((c) => !c.missingBaseline)).toBe(true);

    const missing = buildPlanComparisons(PLAN_VERSION_COMPARISONS, [], {
      projectId: 'proj-koyla-north',
    });
    expect(missing.every((c) => c.missingBaseline)).toBe(true);
  });

  it('builds automatic and community-flagged editorial follow-up queue', () => {
    const queue = buildEditorialFollowUpQueue(SOURCE_DOCUMENTS, ['doc-kn-rr-v2'], {
      referenceDate: '2026-12-27',
    });
    const byId = new Map(queue.map((q) => [q.docId, q]));
    expect(byId.get('doc-kn-missing-annex').priority).toBe('high');
    expect(byId.get('doc-iv-broken-order').reasonCodes).toContain('url_validation_failed');
    expect(byId.get('doc-bx-renewal-v1').reasonCodes).toContain('verification_stale');
    expect(byId.get('doc-bx-conflict-order').reasonCodes).toContain('conflict_resolution_needed');
    expect(byId.get('doc-kn-rr-v2').reasonCodes).toContain('community_flagged');
  });

  it('handles document retrieval failure and empty states with recovery hints', () => {
    const errRes = loadDocumentIndex({ simulateFailure: true, documents: SOURCE_DOCUMENTS });
    expect(errRes.ok).toBe(false);
    expect(errRes.state).toBe('error');
    expect(errRes.recoveryHint).toContain('official');

    const emptyRes = loadDocumentIndex({ simulateFailure: false, documents: [] });
    expect(emptyRes.ok).toBe(true);
    expect(emptyRes.state).toBe('empty');
  });

  it('redacts sensitive values when building printable checklist packet', () => {
    const packet = buildPrintableChecklistPacket({
      projectName: 'Koyla North',
      jurisdiction: 'State R&R Directorate',
      pathwayLabel: 'Displacement',
      checkedItems: ['Logged notice'],
      entries: [
        {
          type: 'acknowledgement',
          date: '2026-12-20',
          noticeRef: 'ACK/2026/991234',
          notes: 'Contact 9876543210 aadhaar 1234 5678 9012',
        },
      ],
      questions: ['Which order governs?'],
      referenceDate: '2026-12-27',
    });
    expect(packet.redactionCount).toBeGreaterThanOrEqual(2);
    expect(packet.text).not.toContain('9876543210');
    expect(packet.text).not.toContain('1234 5678 9012');
    expect(packet.text).toContain('ACK/…/***34');
  });
});
