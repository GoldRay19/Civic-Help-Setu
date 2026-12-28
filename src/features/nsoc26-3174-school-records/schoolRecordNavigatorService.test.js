import { describe, expect, it } from 'vitest';
import {
  BOARD_CORRECTION_BRANCHES,
  getBoardCorrectionBranch,
  getCorrectionVsChangeNotice,
  getRecordPathway,
  getSchoolAuthority,
  getSchoolAuthorityResponsibilities,
  getSchoolSourceFreshness,
  getMinorPrivacyNotice,
  RECORD_PATHWAYS,
  SCHOOL_RECORD_AUTHORITIES,
  validateApplicationDraft,
  validateChronologyEntry,
} from './schoolRecordNavigatorService';

const validChronology = (overrides = {}) => ({
  date: '2026-12-28',
  office: 'District Education Office',
  event: 'Application acknowledgement received',
  status: 'Follow-up requested after seven working days',
  note: 'Keep the signed acknowledgement in the parent-held file.',
  ...overrides,
});

const validDraft = (overrides = {}) => ({
  authorityId: 'government-school',
  pathwayId: 'transfer-certificate',
  jurisdiction: 'Ghaziabad, Uttar Pradesh',
  boardName: '',
  requestedAction: 'Request the school to issue an authenticated transfer certificate and confirm the required clearance steps.',
  ...overrides,
});

describe('certificate pathways and responsible authorities', () => {
  it('separates first TC, duplicate TC, school record correction and board correction', () => {
    expect(RECORD_PATHWAYS.map((item) => item.id)).toEqual([
      'transfer-certificate',
      'duplicate-transfer-certificate',
      'school-record-correction',
      'board-certificate-correction',
    ]);
    expect(getRecordPathway('unknown')).toBeNull();
    expect(getRecordPathway('duplicate-transfer-certificate').overview).toContain('does not change');
  });

  it('identifies school, block / district and board responsibility', () => {
    expect(getRecordPathway('transfer-certificate').responsible).toContain('Head of Institution');
    expect(getRecordPathway('school-record-correction').responsible).toContain('Block / District');
    expect(getRecordPathway('board-certificate-correction').responsible).toContain('examination board');
  });

  it('provides separate CBSE, state-board and government-school authority profiles', () => {
    expect(SCHOOL_RECORD_AUTHORITIES.map((item) => item.id)).toEqual(['cbse', 'state-board', 'government-school']);
    expect(getSchoolAuthority('cbse').sources.some((source) => source.url.includes('cbse.gov.in'))).toBe(true);
    expect(getSchoolAuthority('unknown')).toBeNull();
  });

  it('requires a State / UT board name for state-board cases', () => {
    const result = getSchoolAuthorityResponsibilities('state-board', 'board-certificate-correction');
    expect(result.authority).toContain('State');
    expect(result.responsible).toContain('examination board');
    expect(result.caution).toContain('differ');
  });

  it('separates spelling, date-of-birth, substantive name and parent-name correction branches', () => {
    expect(BOARD_CORRECTION_BRANCHES.map((item) => item.id)).toEqual([
      'spelling-typographical',
      'date-of-birth-typographical',
      'substantive-name-change',
      'parent-guardian-name',
    ]);
    expect(getBoardCorrectionBranch('date-of-birth-typographical').caution).toContain('Do not assume a date of birth can be changed');
    expect(getBoardCorrectionBranch('substantive-name-change').guidance).toContain('Government Gazette');
    expect(getBoardCorrectionBranch('unknown')).toBeNull();
  });

  it('distinguishes a correction from a substantive change', () => {
    expect(getCorrectionVsChangeNotice()).toContain('correction aligns');
    expect(getCorrectionVsChangeNotice()).toContain('substantive change');
  });

  it('marks current, stale and invalid source check dates', () => {
    const source = getSchoolAuthority('cbse').sources[0];
    expect(getSchoolSourceFreshness(source, Date.parse('2026-12-28T00:00:00Z')).status).toBe('recent');
    expect(getSchoolSourceFreshness({ ...source, checkedAt: '2024-01-01' }, Date.parse('2026-12-28T00:00:00Z')).status).toBe('stale');
    expect(getSchoolSourceFreshness({ ...source, checkedAt: 'not-a-date' }).status).toBe('unknown');
  });
});

describe('parent-held application draft', () => {
  it('creates a non-identifying application draft', () => {
    const result = validateApplicationDraft(validDraft());
    expect(result.ok).toBe(true);
    expect(result.draft.status).toBe('draft-not-submitted');
    expect(result.draft.notice).toContain('has not been sent');
    expect(result.draft).not.toHaveProperty('childName');
    expect(result.draft).not.toHaveProperty('dateOfBirth');
  });

  it('requires a state-board name for state-board cases', () => {
    const result = validateApplicationDraft(validDraft({ authorityId: 'state-board', boardName: '' }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('official State / UT board name');
  });

  it('rejects invalid pathways and short administrative descriptions', () => {
    const result = validateApplicationDraft(validDraft({ pathwayId: 'unknown', requestedAction: 'Fix it' }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('certificate pathway');
    expect(result.errors.join(' ')).toContain('administrative action');
  });

  it('rejects child identifiers and personal details in the request text', () => {
    expect(validateApplicationDraft(validDraft({ requestedAction: 'Correct child name and DOB 12/04/2012 in the school register.' })).ok).toBe(false);
    expect(validateApplicationDraft(validDraft({ requestedAction: 'Student ID 123456789012 has to be changed in the record.' })).ok).toBe(false);
  });
});

describe('parent-held chronology and minor privacy', () => {
  it('accepts a non-identifying dated office chronology entry', () => {
    const result = validateChronologyEntry(validChronology());
    expect(result.ok).toBe(true);
    expect(result.entry.privacy).toBe('non-identifying-parent-held-chronology');
  });

  it('rejects names, DOB, Aadhaar, student ID, admission and roll numbers', () => {
    const unsafeNotes = [
      'Child name is written incorrectly.',
      'DOB 12/04/2012 should be corrected.',
      'Aadhaar number needs to be updated.',
      'Student ID 123456789012 is incorrect.',
      'Admission number should be changed.',
      'Roll number 1234567890 is not correct.',
    ];
    for (const note of unsafeNotes) {
      expect(validateChronologyEntry(validChronology({ note })).ok).toBe(false);
    }
  });

  it('rejects impossible calendar dates and overly long notes', () => {
    expect(validateChronologyEntry(validChronology({ date: '2026-02-31' })).ok).toBe(false);
    expect(validateChronologyEntry(validChronology({ note: 'x'.repeat(241) })).ok).toBe(false);
  });

  it('keeps the privacy notice explicit about child identity and certificate images', () => {
    const notice = getMinorPrivacyNotice();
    expect(notice).toContain('child’s name');
    expect(notice).toContain('student ID');
    expect(notice).toContain('certificate image');
  });
});
