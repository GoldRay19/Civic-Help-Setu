import { describe, expect, it } from 'vitest';
import { canMarkSessionVerified, createSessionVerification, explainSessionStage, filterSessionChecklist, isCurrentSessionDate, safeSessionSource, sessionChecklistSummary, sessionProgress, validateSessionDetails } from './PublicVaccinationSessionVerificationGuideWorkflow';
const rows = [{ id: '1', title: 'Venue', detail: 'Confirm address' }, { id: '2', title: 'Eligibility', detail: 'Check age group' }];
describe('vaccination session verification workflow', () => {
  it('searches session checklist fields', () => { expect(filterSessionChecklist(rows, 'venue')).toHaveLength(1); expect(filterSessionChecklist(rows, 'age')[0].id).toBe('2'); });
  it('keeps all items when search is empty', () => expect(filterSessionChecklist(rows, '')).toHaveLength(2));
  it('calculates a bounded progress value', () => { expect(sessionProgress(1, 4)).toBe(25); expect(sessionProgress(9, 4)).toBe(100); expect(sessionProgress(0, 0)).toBe(0); });
  it('validates facility, date and official source', () => { expect(validateSessionDetails({ facility: 'PHC', sessionDate: '2026-12-30', source: 'Health department' }).valid).toBe(true); expect(validateSessionDetails({}).errors).toHaveLength(3); });
  it('explains verification stages', () => { expect(explainSessionStage('Session reconfirmed')).toContain('travelling'); expect(explainSessionStage('unknown')).toContain('forwarded messages'); });
  it('creates a record without claiming live availability', () => { const record = createSessionVerification({ facility: 'PHC', date: '2026-12-30', source: 'Official notice' }); expect(record.liveAvailabilityConfirmed).toBe(false); });
  it('marks only complete verification records as ready', () => { expect(canMarkSessionVerified({ facility: 'PHC', date: '2026-12-30', source: 'notice' })).toBe(true); expect(canMarkSessionVerified({ facility: 'PHC' })).toBe(false); });
  it('summarizes completed checklist rows', () => expect(sessionChecklistSummary(rows, ['1'])).toEqual({ total: 2, complete: 1, pending: 1 }));
  it('checks dates and sanitizes displayed source text', () => { expect(isCurrentSessionDate('2026-12-30', new Date('2026-12-29'))).toBe(true); expect(safeSessionSource('<notice>')).toBe('notice'); });
});
