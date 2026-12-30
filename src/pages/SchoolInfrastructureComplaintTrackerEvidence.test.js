import { describe, expect, it } from 'vitest';
import { buildSubmissionChecklist, canShareEvidence, evidenceGuidance, getEvidenceAdvice, infrastructureCategories, normalizeInfrastructureCategory, prepareEvidenceRecord, shouldEscalateSafetyRisk, summarizeEvidence, validateEvidenceRecord } from './SchoolInfrastructureEvidence';
const valid = { category: 'Drinking water', location: 'North block', description: 'Water taps are not working in the north block.', observedOn: '2026-12-30' };
describe('school infrastructure evidence preparation', () => {
  it('offers a defined set of infrastructure categories', () => expect(infrastructureCategories.length).toBeGreaterThan(5));
  it('normalizes known category labels', () => expect(normalizeInfrastructureCategory(' drinking water ')).toBe('Drinking water'));
  it('uses a safe fallback for unknown categories', () => expect(normalizeInfrastructureCategory('unknown')).toBe('Other'));
  it('prepares trimmed evidence records', () => { const record = prepareEvidenceRecord(valid); expect(record.location).toBe('North block'); expect(record.evidenceReminder).toContain('safely'); });
  it('validates required factual details', () => { expect(validateEvidenceRecord(valid).valid).toBe(true); expect(validateEvidenceRecord({}).errors).toHaveLength(3); });
  it('provides category-specific advice', () => expect(getEvidenceAdvice('Electricity and lighting')).toContain('exposed wiring'));
  it('keeps advice available for all configured categories', () => expect(Object.keys(evidenceGuidance).length).toBe(infrastructureCategories.length));
  it('flags immediate safety concerns for escalation', () => { expect(shouldEscalateSafetyRisk({ immediateDanger: true })).toBe(true); expect(shouldEscalateSafetyRisk({ immediateDanger: false })).toBe(false); });
  it('builds a preparation checklist', () => { const checklist = buildSubmissionChecklist(valid); expect(checklist).toHaveLength(5); expect(checklist[0].complete).toBe(true); });
  it('summarizes the record without private identifiers', () => expect(summarizeEvidence(valid)).toContain('North block'));
  it('requires consent before sharing evidence', () => { expect(canShareEvidence(valid, true)).toBe(true); expect(canShareEvidence(valid, false)).toBe(false); });
});
