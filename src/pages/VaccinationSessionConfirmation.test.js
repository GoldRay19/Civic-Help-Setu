import { describe, expect, it } from 'vitest';
import { buildVaccinationConfirmationQuestions, shouldReconfirmSession, summarizeSessionCheck, vaccinationRecordChecklist } from './VaccinationSessionConfirmation';
describe('vaccination session confirmation safeguards', () => {
  it('provides practical questions before travel', () => {
    const questions = buildVaccinationConfirmationQuestions();
    expect(questions).toHaveLength(6);
    expect(questions.join(' ')).toContain('venue changed');
  });
  it('does not claim live availability from a saved session check', () => {
    const summary = summarizeSessionCheck({ facility: 'PHC', date: '2026-12-30', source: 'Official notice' });
    expect(summary.liveAvailability).toContain('Not verified');
  });
  it('trims facility and source text', () => {
    const summary = summarizeSessionCheck({ facility: ' PHC ', source: ' notice ' });
    expect(summary.facility).toBe('PHC');
    expect(summary.source).toBe('notice');
  });
  it('requests reconfirmation when no prior check exists', () => {
    expect(shouldReconfirmSession('')).toBe(true);
  });
  it('requests reconfirmation after the selected interval', () => {
    expect(shouldReconfirmSession('2026-12-28T00:00:00Z', 24, new Date('2026-12-30T00:00:00Z'))).toBe(true);
  });
  it('does not require immediate reconfirmation for a recent check', () => {
    expect(shouldReconfirmSession('2026-12-30T00:00:00Z', 24, new Date('2026-12-30T01:00:00Z'))).toBe(false);
  });
  it('lists the essential confirmation fields', () => {
    expect(vaccinationRecordChecklist()).toContain('Reconfirmation before travel');
  });
});
