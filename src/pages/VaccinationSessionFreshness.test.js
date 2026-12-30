import { describe, expect, it } from 'vitest';
import { getSessionSourceWarning, isSessionNoticeRecent } from './VaccinationSessionFreshness';
describe('session notice freshness', () => {
  it('accepts a recent dated notice', () => expect(isSessionNoticeRecent('2026-12-20', 30, new Date('2026-12-30'))).toBe(true));
  it('rejects an old notice', () => expect(isSessionNoticeRecent('2026-10-01', 30, new Date('2026-12-30'))).toBe(false));
  it('rejects an invalid notice date', () => expect(isSessionNoticeRecent('unknown')).toBe(false));
  it('shows an official-source reminder', () => expect(getSessionSourceWarning(true)).toContain('facility'));
  it('warns when a source is not official', () => expect(getSessionSourceWarning(false)).toContain('unverified'));
});
