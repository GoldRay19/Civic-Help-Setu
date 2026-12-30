import { describe, expect, it } from 'vitest';
import { buildBloodBankVerificationQuestions, createFacilityVerificationNote, needsLicenceRecheck, validateFacilityContact } from './BloodBankFacilityVerification';
describe('blood bank facility verification support', () => {
  it('provides questions about issuing authority and validity', () => {
    const questions = buildBloodBankVerificationQuestions();
    expect(questions).toHaveLength(6);
    expect(questions.join(' ')).toContain('validity period');
  });
  it('creates a note without asserting stock status', () => {
    const note = createFacilityVerificationNote({ name: 'Centre', authority: 'Regulator', checkedOn: '2026-12-30', source: 'Register' });
    expect(note.name).toBe('Centre');
    expect(note.stockStatus).toContain('Not established');
  });
  it('trims facility and authority details', () => {
    const note = createFacilityVerificationNote({ name: ' Centre ', authority: ' Board ' });
    expect(note.name).toBe('Centre');
    expect(note.authority).toBe('Board');
  });
  it('requests a recheck when no verification date exists', () => {
    expect(needsLicenceRecheck('')).toBe(true);
  });
  it('requests a recheck when the saved verification is old', () => {
    expect(needsLicenceRecheck('2026-01-01', 90, new Date('2026-12-30'))).toBe(true);
  });
  it('does not require a recheck for a recent record', () => {
    expect(needsLicenceRecheck('2026-12-20', 90, new Date('2026-12-30'))).toBe(false);
  });
  it('identifies available contact channels', () => {
    expect(validateFacilityContact({ phone: '0123', officialPage: '/contact' })).toEqual({ hasContact: true, hasOfficialPage: true });
  });
});
