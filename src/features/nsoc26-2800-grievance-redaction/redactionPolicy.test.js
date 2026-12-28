import { describe, expect, it } from 'vitest';
import {
  createManualFinding,
  findCustomTermMatches,
  getRedactionCategory,
  getRedactionConfidenceDescription,
  getRedactionDataHandlingNotice,
  getRedactionLimitations,
  maskSensitiveValue,
  redactText,
  resolveOverlappingFindings,
  scanForSensitiveInformation,
  validateFindingSelection,
} from './redactionPolicy';

describe('deterministic redaction pattern engine', () => {
  it('detects common Indian identifier patterns without uploading text', () => {
    const text = [
      'Aadhaar-like value: 1234 5678 9012',
      'PAN-like value: ABCDE1234F',
      'Contact: 9876543210',
      'Email: person@example.test',
      'IFSC: HDFC0001234',
    ].join('\n');
    const findings = scanForSensitiveInformation(text);
    const categories = findings.map((item) => item.category);
    expect(categories).toContain('aadhaar');
    expect(categories).toContain('pan');
    expect(categories).toContain('phone');
    expect(categories).toContain('email');
    expect(categories).toContain('ifsc');
    expect(findings.every((item) => item.value && item.maskedValue)).toBe(true);
  });

  it('detects contextual name, address and date fields with medium confidence', () => {
    const text = [
      'Complainant: Riya Sharma',
      'Residential address: 12 Example Road, Sample City',
      'Date of birth: 02/03/1990',
    ].join('\n');
    const findings = scanForSensitiveInformation(text);
    expect(findings.some((item) => item.category === 'person-name' && item.confidence === 'medium')).toBe(true);
    expect(findings.some((item) => item.category === 'address' && item.confidence === 'medium')).toBe(true);
    expect(findings.some((item) => item.category === 'date-of-birth')).toBe(true);
  });

  it('does not mark ordinary text as a supported identifier', () => {
    expect(scanForSensitiveInformation('The road needs repair near the public park.')).toEqual([]);
  });

  it('masks matched values before displaying a finding summary', () => {
    expect(maskSensitiveValue('9876543210')).toBe('98••••••10');
    expect(maskSensitiveValue('abc')).toBe('•••');
    expect(scanForSensitiveInformation('Contact 9876543210')[0].maskedValue).not.toContain('9876543210');
  });

  it('uses escaped user-defined terms and matches repeated occurrences', () => {
    const text = 'The location called A+B appears twice: A+B.';
    const findings = findCustomTermMatches(text, ['A+B']);
    expect(findings).toHaveLength(2);
    expect(findings.every((item) => item.origin === 'user-defined-term')).toBe(true);
  });

  it('resolves overlapping pattern findings using explicit priority', () => {
    const resolved = resolveOverlappingFindings([
      { id: 'medium', start: 10, end: 22, priority: 50 },
      { id: 'high', start: 10, end: 22, priority: 100 },
      { id: 'adjacent', start: 22, end: 30, priority: 80 },
    ]);
    expect(resolved.map((item) => item.id)).toEqual(['high', 'adjacent']);
  });

  it('validates selection boundaries and prevents overlapping redactions', () => {
    expect(validateFindingSelection([{ id: 'a', start: 1, end: 4 }], 10)).toEqual([]);
    expect(validateFindingSelection([{ id: 'a', start: -1, end: 4 }], 10).length).toBeGreaterThan(0);
    expect(validateFindingSelection([
      { id: 'a', start: 1, end: 5 },
      { id: 'b', start: 4, end: 7 },
    ], 10).join(' ')).toContain('overlap');
  });

  it('redacts selected spans from right to left and preserves unselected content', () => {
    const text = 'Contact 9876543210 or email person@example.test for follow-up.';
    const findings = scanForSensitiveInformation(text);
    const result = redactText(text, findings);
    expect(result.ok).toBe(true);
    expect(result.appliedCount).toBe(2);
    expect(result.text).toContain('[REDACTED:PHONE]');
    expect(result.text).toContain('[REDACTED:EMAIL]');
    expect(result.text).toContain('for follow-up.');
    expect(result.text).not.toContain('9876543210');
  });

  it('does not redact unselected findings', () => {
    const text = 'PAN ABCDE1234F is printed on the application.';
    const findings = scanForSensitiveInformation(text).map((item) => ({ ...item, selected: false }));
    const result = redactText(text, findings);
    expect(result.ok).toBe(true);
    expect(result.appliedCount).toBe(0);
    expect(result.text).toBe(text);
  });

  it('supports an exact manual finding and reports when the term is absent', () => {
    const text = 'The park officer is named Riya Sharma in this sample.';
    const result = createManualFinding(text, 'Riya Sharma');
    expect(result.ok).toBe(true);
    expect(result.finding.category).toBe('custom-term');
    expect(createManualFinding(text, 'Not present').ok).toBe(false);
  });

  it('exposes category descriptions and limitations for explainability', () => {
    expect(getRedactionCategory('aadhaar').confidence).toBe('high');
    expect(getRedactionConfidenceDescription('medium')).toContain('false positives');
    expect(getRedactionLimitations().length).toBeGreaterThanOrEqual(5);
    expect(getRedactionDataHandlingNotice()).toContain('not sent to a server');
  });
});
