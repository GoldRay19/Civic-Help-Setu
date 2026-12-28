export const REDACTION_POLICY_VERSION = '2026.1';

export const REDACTION_CATEGORIES = Object.freeze([
  { id: 'aadhaar', label: 'Aadhaar-like 12-digit identifier', confidence: 'high', priority: 100 },
  { id: 'pan', label: 'PAN-like identifier', confidence: 'high', priority: 95 },
  { id: 'email', label: 'Email address', confidence: 'high', priority: 90 },
  { id: 'phone', label: 'Indian mobile / phone number', confidence: 'high', priority: 85 },
  { id: 'ifsc', label: 'IFSC-like bank branch code', confidence: 'high', priority: 80 },
  { id: 'account', label: 'Bank / account number pattern', confidence: 'medium', priority: 70 },
  { id: 'date-of-birth', label: 'Date of birth near a labelled field', confidence: 'medium', priority: 65 },
  { id: 'person-name', label: 'Name near a personal-role label', confidence: 'medium', priority: 60 },
  { id: 'address', label: 'Address near a labelled field', confidence: 'medium', priority: 55 },
  { id: 'vehicle-id', label: 'Vehicle registration-like identifier', confidence: 'medium', priority: 50 },
  { id: 'custom-term', label: 'User-defined redaction term', confidence: 'user-selected', priority: 110 },
]);

const RULES = Object.freeze([
  { id: 'aadhaar', confidence: 'high', priority: 100, pattern: /\b(?:\d{4}[ -]?){2}\d{4}\b/g, group: 0 },
  { id: 'pan', confidence: 'high', priority: 95, pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi, group: 0 },
  { id: 'email', confidence: 'high', priority: 90, pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, group: 0 },
  { id: 'phone', confidence: 'high', priority: 85, pattern: /(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}\b/g, group: 0 },
  { id: 'ifsc', confidence: 'high', priority: 80, pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, group: 0 },
  { id: 'account', confidence: 'medium', priority: 70, pattern: /\b(?:account|a\/c|acct)(?:\s*(?:no\.?|number))?\s*[:#-]?\s*([A-Z0-9-]{6,24})\b/gi, group: 1 },
  { id: 'date-of-birth', confidence: 'medium', priority: 65, pattern: /\b(?:date of birth|dob|birth date)\s*[:#-]?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})/gi, group: 1 },
  { id: 'person-name', confidence: 'medium', priority: 60, pattern: /\b(?:complainant|applicant|respondent|witness|victim|informant|petitioner|employee|officer name)\s*[:#-]\s*([A-Z][A-Z.' -]{1,60})/gi, group: 1 },
  { id: 'address', confidence: 'medium', priority: 55, pattern: /\b(?:residential address|home address|postal address|address)\s*[:#-]\s*([^\n;]{5,160})/gi, group: 1 },
  { id: 'vehicle-id', confidence: 'medium', priority: 50, pattern: /\b[A-Z]{2}[ -]?\d{1,2}[ -]?[A-Z]{1,3}[ -]?\d{3,4}\b/gi, group: 0 },
]);

const escapeRegExp = (value) => String(value).replace(/[.*+?^$()|[\]\\]/g, '\\$&');

export function normalizeRedactionText(value) {
  return String(value || '').normalize('NFKC');
}

export function getRedactionCategory(categoryId) {
  return REDACTION_CATEGORIES.find((item) => item.id === categoryId) || null;
}

function extractGroupRange(match, groupIndex) {
  if (!groupIndex) return { start: match.index, end: match.index + match[0].length, value: match[0] };
  const groupValue = match[groupIndex];
  if (!groupValue) return null;
  const relativeStart = match[0].lastIndexOf(groupValue);
  if (relativeStart < 0) return null;
  const start = match.index + relativeStart;
  return { start, end: start + groupValue.length, value: groupValue };
}

function collectPatternMatches(text, rule) {
  const matches = [];
  const pattern = new RegExp(rule.pattern.source, rule.pattern.flags);
  let match = pattern.exec(text);
  while (match) {
    const range = extractGroupRange(match, rule.group);
    if (range && range.end > range.start) {
      matches.push({
        id: rule.id + ':' + range.start + ':' + range.end,
        category: rule.id,
        start: range.start,
        end: range.end,
        value: range.value,
        confidence: rule.confidence,
        priority: rule.priority,
        origin: 'deterministic-pattern',
        selected: rule.confidence === 'high',
      });
    }
    if (match[0] === '') pattern.lastIndex += 1;
    match = pattern.exec(text);
  }
  return matches;
}

export function findCustomTermMatches(text, terms = []) {
  const source = normalizeRedactionText(text);
  const matches = [];
  for (const [index, termValue] of terms.entries()) {
    const term = String(termValue || '').trim();
    if (!term || term.length > 120) continue;
    const pattern = new RegExp(escapeRegExp(term), 'giu');
    let match = pattern.exec(source);
    while (match) {
      matches.push({
        id: 'custom-term:' + index + ':' + match.index + ':' + (match.index + match[0].length),
        category: 'custom-term',
        start: match.index,
        end: match.index + match[0].length,
        value: match[0],
        confidence: 'user-selected',
        priority: 110,
        origin: 'user-defined-term',
        selected: true,
      });
      if (match[0] === '') pattern.lastIndex += 1;
      match = pattern.exec(source);
    }
  }
  return matches;
}

export function resolveOverlappingFindings(findings) {
  const sorted = [...findings].sort((left, right) =>
    right.priority - left.priority
    || left.start - right.start
    || (right.end - right.start) - (left.end - left.start)
  );
  const accepted = [];
  for (const candidate of sorted) {
    const overlaps = accepted.some((item) => candidate.start < item.end && candidate.end > item.start);
    if (!overlaps) accepted.push(candidate);
  }
  return accepted.sort((left, right) => left.start - right.start || left.end - right.end);
}

export function scanForSensitiveInformation(text, customTerms = []) {
  const source = normalizeRedactionText(text);
  if (!source) return [];
  const matches = RULES.flatMap((rule) => collectPatternMatches(source, rule));
  matches.push(...findCustomTermMatches(source, customTerms));
  return resolveOverlappingFindings(matches).map((item, index) => ({
    ...item,
    sequence: index + 1,
    maskedValue: maskSensitiveValue(item.value),
    reviewed: false,
  }));
}

export function maskSensitiveValue(value) {
  const text = String(value || '');
  if (text.length <= 4) return '•'.repeat(text.length);
  const visible = Math.min(2, Math.floor(text.length / 4));
  return text.slice(0, visible) + '•'.repeat(Math.max(2, text.length - visible * 2)) + text.slice(-visible);
}

export function validateFindingSelection(findings, textLength) {
  const errors = [];
  const ids = new Set();
  for (const item of findings || []) {
    if (!item.id || ids.has(item.id)) errors.push('Redaction finding IDs must be unique.');
    ids.add(item.id);
    if (!Number.isInteger(item.start) || !Number.isInteger(item.end) || item.start < 0 || item.end <= item.start || item.end > textLength) {
      errors.push('A redaction range is outside the source text.');
    }
  }
  const sorted = [...(findings || [])].sort((a, b) => a.start - b.start);
  for (let index = 1; index < sorted.length; index += 1) {
    if (sorted[index].start < sorted[index - 1].end) errors.push('Redaction ranges overlap. Resolve the conflict before applying.');
  }
  return [...new Set(errors)];
}

export function redactText(text, findings, options = {}) {
  const source = normalizeRedactionText(text);
  const selected = (findings || []).filter((item) => item.selected);
  const errors = validateFindingSelection(selected, source.length);
  if (errors.length) return { ok: false, errors };
  const replacementPrefix = String(options.replacementPrefix || 'REDACTED').replace(/[^A-Z0-9_-]/gi, '').slice(0, 24) || 'REDACTED';
  let output = source;
  const applied = [...selected].sort((a, b) => b.start - a.start);
  for (const item of applied) {
    const category = String(item.category || 'data').replace(/[^a-z0-9_-]/gi, '').toUpperCase();
    const replacement = '[' + replacementPrefix + ':' + category + ']';
    output = output.slice(0, item.start) + replacement + output.slice(item.end);
  }
  return {
    ok: true,
    text: output,
    appliedCount: applied.length,
    categories: [...new Set(applied.map((item) => item.category))],
    originalLength: source.length,
    redactedLength: output.length,
  };
}

export function createManualFinding(text, term, category = 'custom-term') {
  const source = normalizeRedactionText(text);
  const value = String(term || '');
  if (!value.trim()) return { ok: false, error: 'Enter a term to redact.' };
  if (value.length > 120) return { ok: false, error: 'A manual term must be 120 characters or fewer.' };
  const start = source.indexOf(value);
  if (start < 0) return { ok: false, error: 'The exact term was not found in the source text.' };
  return {
    ok: true,
    finding: {
      id: 'manual:' + start + ':' + (start + value.length),
      category,
      start,
      end: start + value.length,
      value,
      maskedValue: maskSensitiveValue(value),
      confidence: 'user-selected',
      priority: 110,
      origin: 'manual-selection',
      selected: true,
      reviewed: true,
    },
  };
}

export function getRedactionConfidenceDescription(confidence) {
  const descriptions = {
    high: 'High-confidence pattern match. Still verify the exact span before publication.',
    medium: 'Contextual pattern match. Review for false positives and missed surrounding details.',
    'user-selected': 'Manually selected by the user. Confirm that the selected text is the intended private information.',
    low: 'Low-confidence candidate. Do not redact automatically; inspect manually.',
  };
  return descriptions[confidence] || 'Confidence is unknown. Human review is required.';
}

export function getRedactionLimitations() {
  return [
    'Pattern matching cannot identify every person, private fact, indirect identifier or contextual clue.',
    'Names and addresses may be missed when they do not follow recognizable labels.',
    'A detected number may be a public reference rather than personal data; verify context before redacting.',
    'This text-only tool does not inspect images, scans, PDF metadata, office document metadata or hidden attachments.',
    'Redaction does not establish that a grievance allegation is true or false and does not provide a legal conclusion.',
    'A human reviewer must inspect the complete redacted text before any public release.',
  ];
}

export function getRedactionDataHandlingNotice() {
  return 'Source text and detected values remain in page memory only. They are not sent to a server or saved in browser storage. Export contains redacted text and non-sensitive review metadata only.';
}


export function buildFindingContext(text, finding, radius = 32, allFindings = []) {
  const source = normalizeRedactionText(text);
  if (!finding || !Number.isInteger(finding.start) || !Number.isInteger(finding.end)) return null;
  const start = Math.max(0, finding.start);
  const end = Math.min(source.length, finding.end);
  if (end <= start) return null;
  const beforeStart = Math.max(0, start - Math.max(0, radius));
  const afterEnd = Math.min(source.length, end + Math.max(0, radius));
  const overlapping = (allFindings || []).filter((item) =>
    item.id !== finding.id && item.start < afterEnd && item.end > beforeStart
  );
  const maskRange = (segmentStart, segmentEnd) => {
    let output = '';
    let cursor = segmentStart;
    const ranges = [
      ...overlapping.map((item) => ({ start: Math.max(segmentStart, item.start), end: Math.min(segmentEnd, item.end) })),
      { start, end },
    ].filter((item) => item.end > item.start).sort((left, right) => left.start - right.start);
    for (const range of ranges) {
      if (range.start > cursor) output += source.slice(cursor, range.start);
      output += '•'.repeat(range.end - Math.max(cursor, range.start));
      cursor = Math.max(cursor, range.end);
    }
    if (cursor < segmentEnd) output += source.slice(cursor, segmentEnd);
    return output;
  };
  return {
    before: maskRange(beforeStart, start),
    maskedMatch: '•'.repeat(end - start),
    after: maskRange(end, afterEnd),
  };
}
