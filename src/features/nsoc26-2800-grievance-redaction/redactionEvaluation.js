export function validateAnnotatedSpan(span, textLength) {
  if (!span || !Number.isInteger(span.start) || !Number.isInteger(span.end)) return false;
  if (span.start < 0 || span.end <= span.start || span.end > textLength) return false;
  if (!String(span.category || '').trim()) return false;
  return true;
}

export function spansMatch(predicted, expected) {
  return predicted.start === expected.start
    && predicted.end === expected.end
    && predicted.category === expected.category;
}

export function evaluateDetectionSet(predicted = [], expected = []) {
  const matchedExpected = new Set();
  const truePositives = [];
  const falsePositives = [];

  for (const prediction of predicted) {
    const expectedIndex = expected.findIndex((item, index) =>
      !matchedExpected.has(index) && spansMatch(prediction, item)
    );
    if (expectedIndex >= 0) {
      matchedExpected.add(expectedIndex);
      truePositives.push(prediction);
    } else {
      falsePositives.push(prediction);
    }
  }

  const falseNegatives = expected.filter((item, index) => !matchedExpected.has(index));
  const tp = truePositives.length;
  const fp = falsePositives.length;
  const fn = falseNegatives.length;
  const noLabeledSpans = tp + fp + fn === 0;
  const precision = noLabeledSpans ? null : (tp + fp === 0 ? 0 : tp / (tp + fp));
  const recall = noLabeledSpans ? null : (tp + fn === 0 ? 0 : tp / (tp + fn));
  const f1 = noLabeledSpans || precision + recall === 0 ? null : (2 * precision * recall) / (precision + recall);

  return {
    truePositives: tp,
    falsePositives: fp,
    falseNegatives: fn,
    precision,
    recall,
    f1,
    falsePositiveSpans: falsePositives,
    falseNegativeSpans: falseNegatives,
    exactSpanMatching: true,
    noLabeledSpans,
  };
}

export function evaluateByCategory(predicted = [], expected = []) {
  const categories = [...new Set([
    ...predicted.map((item) => item.category),
    ...expected.map((item) => item.category),
  ])];
  return categories.map((category) => ({
    category,
    ...evaluateDetectionSet(
      predicted.filter((item) => item.category === category),
      expected.filter((item) => item.category === category)
    ),
  }));
}

export function createEvaluationCase(input) {
  const text = String(input?.text || '');
  if (!text.trim()) return { ok: false, error: 'Evaluation text is required.' };
  if (!Array.isArray(input?.expectedSpans)) return { ok: false, error: 'Expected annotated spans are required.' };
  if (input.expectedSpans.some((span) => !validateAnnotatedSpan(span, text.length))) {
    return { ok: false, error: 'An annotated span is outside the evaluation text.' };
  }
  return {
    ok: true,
    evaluationCase: {
      id: input.id || 'evaluation-case-' + Date.now(),
      text,
      expectedSpans: input.expectedSpans.map((span) => ({ ...span })),
      source: String(input.source || 'user-supplied test example').slice(0, 120),
      createdAt: new Date().toISOString(),
    },
  };
}

export function evaluateCase(caseRecord, scanner) {
  if (!caseRecord?.text || typeof scanner !== 'function') return { ok: false, error: 'A valid evaluation case and scanner are required.' };
  const predicted = scanner(caseRecord.text);
  const summary = evaluateDetectionSet(predicted, caseRecord.expectedSpans);
  return {
    ok: true,
    caseId: caseRecord.id,
    summary,
    byCategory: evaluateByCategory(predicted, caseRecord.expectedSpans),
  };
}

export function aggregateEvaluationResults(results = []) {
  const summary = results.reduce((total, item) => ({
    truePositives: total.truePositives + item.summary.truePositives,
    falsePositives: total.falsePositives + item.summary.falsePositives,
    falseNegatives: total.falseNegatives + item.summary.falseNegatives,
  }), { truePositives: 0, falsePositives: 0, falseNegatives: 0 });
  const noLabeledSpans = results.length === 0 || summary.truePositives + summary.falsePositives + summary.falseNegatives === 0;
  const precision = noLabeledSpans ? null : (summary.truePositives + summary.falsePositives === 0
    ? 0
    : summary.truePositives / (summary.truePositives + summary.falsePositives));
  const recall = noLabeledSpans ? null : (summary.truePositives + summary.falseNegatives === 0
    ? 0
    : summary.truePositives / (summary.truePositives + summary.falseNegatives));
  return {
    ...summary,
    precision,
    recall,
    f1: noLabeledSpans || precision + recall === 0 ? null : (2 * precision * recall) / (precision + recall),
    caseCount: results.length,
    noLabeledSpans,
  };
}

export function explainFinding(finding) {
  const labels = {
    aadhaar: 'The text matches a 12-digit grouped identifier pattern commonly used for Aadhaar-like numbers.',
    pan: 'The text matches the letter-and-digit structure commonly used for PAN identifiers.',
    email: 'The text matches a conventional email-address pattern.',
    phone: 'The text matches a 10-digit Indian mobile-number pattern, optionally prefixed by +91.',
    ifsc: 'The text matches the 11-character structure commonly used for IFSC codes.',
    account: 'A bank-account label is followed by an alphanumeric value that may be an account identifier.',
    'date-of-birth': 'A date-like value follows a date-of-birth label.',
    'person-name': 'A personal-role label is followed by a name-like phrase.',
    address: 'An address label is followed by a location-like phrase.',
    'vehicle-id': 'The text matches a common Indian vehicle registration pattern.',
    'custom-term': 'This text was selected by a user-defined term.',
  };
  return {
    explanation: labels[finding?.category] || 'No rule explanation is available.',
    confidence: finding?.confidence || 'unknown',
    requiresHumanReview: true,
    legalConclusion: false,
  };
}

export function getEvaluationCaveats() {
  return [
    'Exact-span precision and recall are meaningful only when the evaluation set has carefully annotated boundaries.',
    'A high score on a small synthetic test set does not establish performance on real grievance documents.',
    'False negatives may expose personal information; false positives may remove public-interest information.',
    'Evaluation examples should be synthetic or explicitly authorized and must not be retained with real personal identifiers.',
    'No automated score can replace human review before publication.',
  ];
}
