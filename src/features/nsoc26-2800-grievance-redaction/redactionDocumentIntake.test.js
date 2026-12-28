import { describe, expect, it } from 'vitest';
import {
  buildFindingContext,
  createPasteIntake,
  getDocumentIntakeLimitations,
  normalizePortalText,
  readLocalTextFile,
  validateSourceText,
  validateTextFile,
} from './redactionDocumentIntake';

describe('local grievance text intake', () => {
  it('normalizes BOM, line endings and null bytes before scanning', () => {
    expect(normalizePortalText('\uFEFFLine one\r\nLine\u0000 two')).toBe('Line one\nLine two');
  });

  it('accepts only bounded plain-text files', () => {
    expect(validateTextFile({ name: 'grievance.txt', type: 'text/plain', size: 500 }).ok).toBe(true);
    expect(validateTextFile({ name: 'grievance.pdf', type: 'application/pdf', size: 500 }).ok).toBe(false);
    expect(validateTextFile({ name: 'large.txt', type: 'text/plain', size: 2 * 1024 * 1024 }).ok).toBe(false);
  });

  it('reads a local text file without uploading or retaining its filename', async () => {
    const file = {
      name: 'private-complaint.txt',
      type: 'text/plain',
      size: 22,
      text: async () => 'A public grievance text.',
    };
    const result = await readLocalTextFile(file);
    expect(result.ok).toBe(true);
    expect(result.intake.uploadPerformed).toBe(false);
    expect(result.intake.originalFileNameStored).toBe(false);
    expect(result.intake).not.toHaveProperty('originalFileName');
  });

  it('rejects empty and oversized pasted text', () => {
    expect(validateSourceText('   ').ok).toBe(false);
    expect(validateSourceText('Public grievance text').ok).toBe(true);
    expect(validateSourceText('x'.repeat(200001)).ok).toBe(false);
  });

  it('creates paste intake metadata without storing any user identity', () => {
    const result = createPasteIntake('A sample grievance.');
    expect(result.ok).toBe(true);
    expect(result.intake.sourceType).toBe('pasted-text');
    expect(result.intake.uploadPerformed).toBe(false);
  });

  it('builds a masked context preview around a finding', () => {
    const context = buildFindingContext('The number is 9876543210 in this example.', {
      start: 14,
      end: 24,
      maskedValue: '98••••••10',
    });
    expect(context.maskedMatch).toBe('98••••••10');
    expect(context.before).toContain('The number is ');
    expect(context.after).toContain(' in this example.');
  });

  it('masks adjacent detected identifiers in context previews', () => {
    const text = 'The number is 9876543210 and email person@example.test';
    const context = buildFindingContext(text, {
      id: 'phone',
      start: 14,
      end: 24,
      maskedValue: '98••••••10',
    }, 32, [{
      id: 'email',
      start: 35,
      end: 54,
      maskedValue: 'pe••••••••••••st',
    }]);
    expect(context.after).not.toContain('person@example.test');
    expect(context.after).toContain('pe••••••••••••st');
  });

  it('documents unsupported document formats and no-OCR limitation', () => {
    const limitations = getDocumentIntakeLimitations().join(' ');
    expect(limitations).toContain('PDF');
    expect(limitations).toContain('does not perform OCR');
  });
});
