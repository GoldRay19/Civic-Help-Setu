import { afterEach, describe, expect, it } from 'vitest';
import { setCurrentActor } from '../../services/accessControl';
import {
  buildSourceProvenanceSummary,
  createSourceConflictDecision,
  createSourceProvenance,
  findSourceVersionConflicts,
  getSourceFreshness,
  validateSourceProvenance,
} from './redactionSourceRegistry';

const sourceInput = {
  portalName: 'Municipal Transparency Portal',
  jurisdiction: 'Example District',
  sourceType: 'official-portal',
  sourceUrl: 'https://example.gov.in/transparency',
  effectiveFrom: '2026-01-01',
  effectiveTo: '',
  lastVerifiedAt: '2026-12-20',
  caseReference: 'PUBLIC-REF-22',
  sourceVersion: 'v2',
};

afterEach(() => setCurrentActor(null));

describe('source provenance and effective dates', () => {
  it('requires an HTTPS source, jurisdiction and effective dates', () => {
    expect(validateSourceProvenance(sourceInput)).toEqual([]);
    expect(validateSourceProvenance({ ...sourceInput, sourceUrl: 'http://example.gov.in' }).join(' ')).toContain('HTTPS');
    expect(validateSourceProvenance({ ...sourceInput, jurisdiction: '' }).join(' ')).toContain('Jurisdiction');
    expect(validateSourceProvenance({ ...sourceInput, sourceUrl: 'https://example.gov.in?access_token=secret' }).join(' ')).toContain('tracking tokens');
    expect(validateSourceProvenance({ ...sourceInput, caseReference: '9876543210' }).join(' ')).toContain('personal identifiers');
  });

  it('creates a source record with an explicit unverified provenance state', () => {
    const result = createSourceProvenance(sourceInput, 'source-1');
    expect(result.ok).toBe(true);
    expect(result.source.provenanceStatus).toBe('user-entered-unverified');
    expect(result.source.id).toBe('source-1');
  });

  it('distinguishes current, stale and out-of-period sources', () => {
    const source = createSourceProvenance(sourceInput, 'source-2').source;
    expect(getSourceFreshness(source, '2026-12-28').status).toBe('current');
    expect(getSourceFreshness({ ...source, lastVerifiedAt: '2020-01-01' }, '2026-12-28').status).toBe('stale');
    expect(getSourceFreshness(source, '2024-12-31').status).toBe('out-of-period');
  });

  it('detects overlapping versions only when source scope matches', () => {
    const first = createSourceProvenance(sourceInput, 'source-a').source;
    const second = createSourceProvenance({ ...sourceInput, sourceVersion: 'v3', sourceUrl: 'https://example.gov.in/transparency-v3' }, 'source-b').source;
    const otherJurisdiction = createSourceProvenance({ ...sourceInput, jurisdiction: 'Other District', sourceVersion: 'v3' }, 'source-c').source;
    expect(findSourceVersionConflicts([first, second])).toHaveLength(1);
    expect(findSourceVersionConflicts([first, otherJurisdiction])).toHaveLength(0);
  });

  it('requires an admin to resolve a source conflict and records the reviewer', () => {
    const conflict = {
      id: 'conflict-1',
      firstSourceId: 'source-a',
      secondSourceId: 'source-b',
    };
    setCurrentActor({ id: 'citizen-1', role: 'citizen', username: 'Citizen' });
    expect(() => createSourceConflictDecision(conflict, 'first-source-current', 'Reviewed')).toThrow(/Not allowed/);
    setCurrentActor({ id: 'admin-1', role: 'admin', username: 'Source Reviewer' });
    expect(createSourceConflictDecision(conflict, 'second-source-current', 'Phone 9876543210 appears in the note.').ok).toBe(false);
    const result = createSourceConflictDecision(conflict, 'second-source-current', 'Newer official circular supersedes prior source.');
    expect(result.ok).toBe(true);
    expect(result.decision.actor).toBe('Source Reviewer');
  });

  it('builds a provenance summary without source text or grievance content', () => {
    const source = createSourceProvenance(sourceInput, 'source-3').source;
    const summary = buildSourceProvenanceSummary(source);
    expect(summary.complete).toBe(true);
    expect(summary.lines.join(' ')).toContain('Municipal Transparency Portal');
    expect(summary.lines.join(' ')).not.toContain('original complaint text');
  });
});
