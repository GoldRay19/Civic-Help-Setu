import { describe, expect, it } from 'vitest';
import {
  aggregateEvaluationResults,
  createEvaluationCase,
  evaluateCase,
  evaluateDetectionSet,
  evaluateByCategory,
  explainFinding,
  getEvaluationCaveats,
} from './redactionEvaluation';
import { scanForSensitiveInformation } from './redactionPolicy';

describe('redaction detection evaluation and explainability', () => {
  it('computes exact-span true positives, false positives and false negatives', () => {
    const predicted = [
      { start: 0, end: 10, category: 'phone' },
      { start: 20, end: 35, category: 'email' },
    ];
    const expected = [
      { start: 0, end: 10, category: 'phone' },
      { start: 22, end: 35, category: 'email' },
      { start: 40, end: 50, category: 'pan' },
    ];
    const result = evaluateDetectionSet(predicted, expected);
    expect(result.truePositives).toBe(1);
    expect(result.falsePositives).toBe(1);
    expect(result.falseNegatives).toBe(2);
    expect(result.exactSpanMatching).toBe(true);
  });

  it('does not report perfect precision or recall for an empty evaluation set', () => {
    const result = evaluateDetectionSet([], []);
    expect(result.noLabeledSpans).toBe(true);
    expect(result.precision).toBeNull();
    expect(result.recall).toBeNull();
    expect(result.f1).toBeNull();
    expect(aggregateEvaluationResults([]).f1).toBeNull();
  });

  it('validates annotated spans before evaluation', () => {
    const valid = createEvaluationCase({
      id: 'case-1',
      text: 'Call 9876543210 for a status update.',
      expectedSpans: [{ start: 5, end: 15, category: 'phone' }],
    });
    expect(valid.ok).toBe(true);
    expect(createEvaluationCase({
      text: 'Short text',
      expectedSpans: [{ start: -1, end: 40, category: 'phone' }],
    }).ok).toBe(false);
  });

  it('runs a scanner against a synthetic annotated case and reports per-category metrics', () => {
    const record = createEvaluationCase({
      id: 'synthetic-1',
      text: 'Contact 9876543210 or send an email to person@example.test.',
      expectedSpans: [
        { start: 8, end: 18, category: 'phone' },
        { start: 39, end: 58, category: 'email' },
      ],
      source: 'synthetic fixture',
    }).evaluationCase;
    const result = evaluateCase(record, scanForSensitiveInformation);
    expect(result.ok).toBe(true);
    expect(result.summary.truePositives).toBe(2);
    expect(evaluateByCategory(scanForSensitiveInformation(record.text), record.expectedSpans)).toHaveLength(2);
  });

  it('explains deterministic detections and keeps legal conclusions out of analytics', () => {
    const explanation = explainFinding({ category: 'phone', confidence: 'high' });
    expect(explanation.explanation).toContain('Indian mobile-number pattern');
    expect(explanation.requiresHumanReview).toBe(true);
    expect(explanation.legalConclusion).toBe(false);
    expect(getEvaluationCaveats().join(' ')).toContain('small synthetic test set');
  });
});
