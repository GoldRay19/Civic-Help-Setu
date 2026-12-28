import { describe, expect, it } from 'vitest';
import {
  buildEvidenceChecklist,
  createCaseNote,
  createChronologyEntry,
  getAuthoritySourceState,
  getPathway,
  RECORD_PATHWAYS,
  validatePrivacySafeCaseLabel,
} from './schoolRecordsNavigatorService';

describe('school record correction pathways', () => {
  it('separates transfer, duplicate, spelling, date and migration routes', () => {
    expect(RECORD_PATHWAYS.map((item) => item.value)).toEqual([
      'transfer',
      'duplicate',
      'correction-name',
      'correction-date',
      'migration',
    ]);
    expect(getPathway('correction-date').steps.join(' ')).toContain('correction window');
  });

  it('requires current authority source information before a source is labelled current', () => {
    expect(getAuthoritySourceState(null).status).toBe('unknown');
    expect(getAuthoritySourceState({
      authority: 'District Education Office',
      url: 'https://example.gov.in/rules',
      checkedAt: '2020-01-01',
    }).status).toBe('stale');
    expect(getAuthoritySourceState({
      authority: 'District Education Office',
      url: 'https://example.gov.in/rules',
      checkedAt: '2026-12-20',
    }).status).toBe('current');
  });

  it('creates parent-held case notes with private labels only', () => {
    const result = createCaseNote({
      pathway: 'transfer',
      caseLabel: 'Transfer case A',
      authorityLevel: 'school',
      stateOrBoard: 'Example State Board',
      notes: 'Application prepared.',
    }, 'case-1');
    expect(result.ok).toBe(true);
    expect(result.note.privacy).toBe('parent-held-local-only');
    expect(createCaseNote({
      pathway: 'transfer',
      caseLabel: 'Aadhaar 123456789012',
      authorityLevel: 'school',
    }).ok).toBe(false);
  });

  it('rejects identity-bearing labels and accepts neutral labels', () => {
    expect(validatePrivacySafeCaseLabel('Correction case B').ok).toBe(true);
    expect(validatePrivacySafeCaseLabel('Student ID 12345678').ok).toBe(false);
    expect(validatePrivacySafeCaseLabel('Full name of child').ok).toBe(false);
  });

  it('creates a parent-held chronology entry with a dated reference', () => {
    const result = createChronologyEntry({
      caseId: 'case-1',
      date: '2026-12-28',
      event: 'Application submitted to school office',
      reference: 'ACK-2026-15',
      status: 'submitted',
    }, 'event-1');
    expect(result.ok).toBe(true);
    expect(result.entry.reference).toBe('ACK-2026-15');
    expect(createChronologyEntry({ caseId: 'case-1', date: 'bad', event: '' }).ok).toBe(false);
  });

  it('builds a pathway-specific evidence checklist without requiring original uploads', () => {
    const items = buildEvidenceChecklist('duplicate', ['acknowledgement', 'prior-certificate']);
    expect(items.some((item) => item.label.includes('prior certificate'))).toBe(true);
    expect(items.some((item) => item.label.includes('dated acknowledgement'))).toBe(true);
  });
});
