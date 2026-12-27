import { describe, expect, it } from 'vitest';
import { EDITORIAL_EXPLANATIONS, MEETING_SUMMARIES, SOURCE_DOCUMENTS } from './catalog.js';
import {
  parseDocumentPack,
  parseIsoDateStrict,
  validateEditorialExplanation,
  validateMeetingSummary,
  validateSourceDocument,
} from './schemas.js';

describe('mineRehabEntitlementNavigator schemas & parsing (#6211)', () => {
  it('parses valid ISO dates and rejects invalid or rollover calendar dates', () => {
    expect(parseIsoDateStrict('2024-02-29').valid).toBe(true);
    expect(parseIsoDateStrict('2026-02-29').valid).toBe(false);
    expect(parseIsoDateStrict('2026-02-30').valid).toBe(false);
    expect(parseIsoDateStrict('27-12-2026').valid).toBe(false);
    expect(parseIsoDateStrict(null).valid).toBe(false);
  });

  it('validates all catalog source documents cleanly', () => {
    for (const doc of SOURCE_DOCUMENTS) {
      const res = validateSourceDocument(doc);
      expect(res.valid, `Expected ${doc.id} to be valid: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('validates all catalog editorial explanations stay separate and linked', () => {
    const ids = new Set(SOURCE_DOCUMENTS.map((d) => d.id));
    for (const exp of EDITORIAL_EXPLANATIONS) {
      const res = validateEditorialExplanation(exp, ids);
      expect(res.valid, `Expected ${exp.id} to be valid: ${res.errors.join('; ')}`).toBe(true);
      expect(res.warnings).toEqual([]);
    }
  });

  it('validates all catalog community meeting summaries', () => {
    for (const mtg of MEETING_SUMMARIES) {
      expect(validateMeetingSummary(mtg).valid).toBe(true);
    }
  });

  it('flags missing jurisdiction, non-HTTPS URL, inverted verification date, and bad pageNumber', () => {
    const broken = {
      id: 'bad-1',
      projectId: 'proj-x',
      phaseId: 'phase-1',
      title: 'Broken doc',
      documentNumber: 'DOC/1',
      version: 'v1',
      issuingAuthority: 'Authority',
      jurisdiction: '',
      clauseRef: 'Sec 1',
      pageNumber: 0,
      status: 'current',
      availability: 'available',
      pathways: ['invalid_pathway'],
      publicationDate: '2026-06-01',
      effectiveDate: '2026-05-01',
      lastVerifiedDate: '2026-04-01',
      sourceUrl: 'http://example.com/bad',
    };
    const res = validateSourceDocument(broken);
    expect(res.valid).toBe(false);
    expect(res.errors).toEqual(
      expect.arrayContaining([
        'Missing required field: jurisdiction',
        'pageNumber must be a positive integer.',
        'Unknown impact pathway: invalid_pathway',
        'lastVerifiedDate cannot precede publicationDate.',
      ]),
    );
    expect(res.warnings.length).toBeGreaterThanOrEqual(1);
  });

  it('parses JSON document packs and separates valid vs invalid records', () => {
    expect(parseDocumentPack('{bad json').ok).toBe(false);
    expect(parseDocumentPack('{"not":"an array"}').ok).toBe(false);

    const mixed = parseDocumentPack(JSON.stringify([SOURCE_DOCUMENTS[0], { id: 'incomplete' }]));
    expect(mixed.ok).toBe(false);
    expect(mixed.records).toHaveLength(1);
    expect(mixed.invalid).toHaveLength(1);
    expect(mixed.invalid[0].id).toBe('incomplete');
  });
});
