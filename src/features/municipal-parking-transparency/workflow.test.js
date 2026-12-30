import { describe, expect, it } from 'vitest';
import {
  PARKING_REVIEW_SCENARIOS,
  REVIEW_STAGES,
  buildScenarioChecklist,
  buildScenarioRequest,
  findReviewScenarios,
  getReviewScenario,
} from './review-workflows.js';
import {
  EVIDENCE_REVIEW_STEPS,
  EVIDENCE_TYPES,
  buildEvidenceSummary,
  createEvidenceIndex,
  evidenceGaps,
  reviewEvidenceItem,
} from './evidence-register.js';

describe('parking transparency review library', () => {
  it('provides a complete ordered review path from identification to closure', () => {
    expect(REVIEW_STAGES[0].id).toBe('identify');
    expect(REVIEW_STAGES.at(-1).id).toBe('close');
    expect(REVIEW_STAGES.length).toBeGreaterThanOrEqual(8);
  });

  it('contains distinct scenario guidance for common parking disputes', () => {
    expect(PARKING_REVIEW_SCENARIOS.length).toBeGreaterThanOrEqual(18);
    expect(getReviewScenario('fee-board-mismatch').category).toBe('fee');
    expect(getReviewScenario('expired-contract').avoid).toContain('Do not assume');
  });

  it('searches scenario title, category and description', () => {
    expect(findReviewScenarios('receipt').some((item) => item.id === 'receipt-not-issued')).toBe(true);
    expect(findReviewScenarios('', 'accessibility').every((item) => item.category === 'accessibility')).toBe(true);
  });

  it('returns a checklist with evidence and question prompts', () => {
    const checklist = buildScenarioChecklist(getReviewScenario('penalty-unclear'));
    expect(checklist.some((item) => item.id.startsWith('evidence-'))).toBe(true);
    expect(checklist.some((item) => item.id.startsWith('question-'))).toBe(true);
    expect(checklist.some((item) => item.id === 'safety')).toBe(true);
  });

  it('does not produce a draft for an unknown scenario', () => {
    expect(buildScenarioRequest(null)).toBe('');
  });

  it('creates a neutral scenario draft with cleaned user context', () => {
    const draft = buildScenarioRequest(getReviewScenario('operator-unclear'), {
      municipality: '<b>Sample Town</b>',
      location: 'Central lot',
      date: '2026-12-30',
      evidence: 'Public notice',
    });
    expect(draft).not.toContain('<b>');
    expect(draft).toContain('not alleging misconduct');
    expect(draft).toContain('Central lot');
  });
});

describe('evidence handling', () => {
  it('defines evidence categories with purpose, minimum fields and redaction rules', () => {
    expect(EVIDENCE_TYPES.length).toBeGreaterThanOrEqual(9);
    expect(EVIDENCE_TYPES.find((item) => item.id === 'payment-proof').redact).toContain('OTP');
  });

  it('includes an ordered evidence review process', () => {
    expect(EVIDENCE_REVIEW_STEPS[0].id).toBe('origin');
    expect(EVIDENCE_REVIEW_STEPS.some((step) => step.id === 'redaction')).toBe(true);
  });

  it('flags missing fields and unconfirmed privacy checks', () => {
    const item = EVIDENCE_TYPES[0];
    const incomplete = reviewEvidenceItem(item, {});
    expect(incomplete.ready).toBe(false);
    expect(incomplete.missing).toContain('Date observed');
  });

  it('marks evidence ready only after fields, source and redaction checks', () => {
    const item = EVIDENCE_TYPES[0];
    const answers = Object.fromEntries(item.minimum.map((field) => [field, true]));
    expect(reviewEvidenceItem(item, { ...answers, sourceConfirmed: true, redactionConfirmed: true }).ready).toBe(true);
  });

  it('creates stable human-readable evidence references', () => {
    const index = createEvidenceIndex([{ type: 'fee-board', title: 'Main gate tariff' }, { type: 'contract', title: 'Tender schedule' }]);
    expect(index.map((item) => item.reference)).toEqual(['E-001', 'E-002']);
  });

  it('finds evidence gaps without requiring a specific evidence format', () => {
    expect(evidenceGaps(['fee-board', 'contract'], [{ type: 'fee-board' }])).toEqual(['contract']);
  });

  it('summarises an empty and populated evidence register', () => {
    expect(buildEvidenceSummary([])).toContain('No evidence');
    expect(buildEvidenceSummary([{ title: 'Tariff photo', observedOn: '2026-12-30', redacted: true }])).toContain('redaction: confirmed');
  });
});
