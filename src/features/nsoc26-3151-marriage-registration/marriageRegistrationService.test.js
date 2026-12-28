import { describe, expect, it } from 'vitest';
import {
  buildMarriageChecklist,
  createAppointmentNote,
  createPreparationCase,
  getMarriageFeeNotice,
  getMarriageJurisdictionGuidance,
  getMarriagePrivacyNotice,
  getMarriageSourceState,
  getMarriageStatutoryRoute,
  MARRIAGE_OFFICIAL_SOURCES,
  MARRIAGE_PATHWAYS,
  MARRIAGE_STATUTORY_ROUTES,
  MARRIAGE_STATES_AND_UTS,
  validatePreparationCase,
} from './marriageRegistrationService';

const source = {
  authority: 'District Marriage Officer',
  url: 'https://example.gov.in/registrar/marriage',
  checkedAt: '2026-12-20',
  jurisdiction: 'Example State / Example District',
};

describe('marriage registration pathway navigator', () => {
  it('keeps civil solemnization, already solemnized, other and unknown routes distinct', () => {
    expect(MARRIAGE_PATHWAYS.map((item) => item.value)).toEqual([
      'civil-solemnization',
      'already-solemnized',
      'other-statutory-route',
      'not-sure',
    ]);
  });

  it('requires registrar jurisdiction and current official source details', () => {
    expect(getMarriageSourceState(null).status).toBe('unknown');
    expect(getMarriageSourceState({ ...source, checkedAt: '2020-01-01' }).status).toBe('stale');
    expect(getMarriageSourceState(source).status).toBe('current');
  });

  it('creates a private preparation case without identity or relationship details', () => {
    const input = {
      pathway: 'civil-solemnization',
      statutoryRoute: 'special-marriage-solemnization',
      residenceDays: '30-or-more',
      state: 'Example State',
      district: 'Example District',
      registrar: 'District Marriage Officer',
      caseLabel: 'Appointment case A',
      notes: 'Confirm current notice process.',
      source,
    };
    expect(validatePreparationCase(input)).toEqual([]);
    const result = createPreparationCase(input, 'case-1');
    expect(result.ok).toBe(true);
    expect(result.record.privacy).toContain('no-identity');
    expect(createPreparationCase({ ...input, caseLabel: 'Partner name and Aadhaar' }).ok).toBe(false);
  });

  it('creates a pathway-specific appointment checklist', () => {
    const items = buildMarriageChecklist('civil-solemnization');
    expect(items.some((item) => item.label.includes('notice period'))).toBe(true);
    expect(items.some((item) => item.label.includes('witness requirements'))).toBe(true);
  });

  it('covers the Special Marriage Act Chapter II and Chapter III routes separately', () => {
    const chapterTwo = getMarriageStatutoryRoute('special-marriage-solemnization');
    const chapterThree = getMarriageStatutoryRoute('special-marriage-registration');
    expect(chapterTwo.sections).toContain('4–13');
    expect(chapterTwo.jurisdiction).toContain('30 days');
    expect(chapterTwo.timeline).toContain('30 days');
    expect(chapterTwo.witnesses).toContain('three witnesses');
    expect(chapterThree.sections).toContain('15–18');
    expect(chapterThree.caution).toContain('Section 15');
  });

  it('distinguishes Hindu Marriage Act Section 8 and State-specific registration rules', () => {
    const hma = getMarriageStatutoryRoute('hindu-marriage-act-section8');
    expect(hma.sections).toBe('Section 8');
    expect(hma.timeline).toContain('no single nationwide 30-day notice period');
    expect(getMarriageStatutoryRoute('state-other-law').timeline).toContain('No nationwide waiting period');
  });

  it('lists all States and UTs and links official India Code / government directories', () => {
    expect(MARRIAGE_STATES_AND_UTS).toHaveLength(36);
    expect(MARRIAGE_OFFICIAL_SOURCES.some((item) => item.url.includes('indiacode.nic.in'))).toBe(true);
    expect(MARRIAGE_OFFICIAL_SOURCES.some((item) => item.url.includes('services.india.gov.in'))).toBe(true);
  });

  it('routes Special Marriage Act jurisdiction by residence duration without asking personal details', () => {
    expect(getMarriageJurisdictionGuidance('special-marriage-solemnization', 'under-30')).toContain('may not yet be met');
    expect(getMarriageJurisdictionGuidance('special-marriage-solemnization', '30-or-more')).toContain('at least one party');
    expect(getMarriageJurisdictionGuidance('hindu-marriage-act-section8', 'unknown')).toContain('State / UT rules');
  });

  it('does not invent a nationwide fee and limits routing to non-sensitive fields', () => {
    expect(getMarriageFeeNotice()).toContain('does not hard-code a fee');
    expect(getMarriagePrivacyNotice()).toContain('Do not enter names, religion, relationship details');
  });

  it('rejects religion, birth date, contact and long numeric identifiers in private notes', () => {
    const result = createPreparationCase({
      pathway: 'civil-solemnization',
      statutoryRoute: 'special-marriage-solemnization',
      residenceDays: 'unknown',
      state: 'Example State',
      district: 'Example District',
      registrar: 'District Marriage Officer',
      caseLabel: 'Appointment case B',
      notes: 'Date of birth 12/03/1990 and religion details.',
    });
    expect(result.ok).toBe(false);
    expect(createAppointmentNote({
      caseId: 'case-1',
      date: '2026-12-28',
      event: 'Religion and partner name details',
    }).ok).toBe(false);
  });

  it('stores only non-sensitive appointment follow-up notes', () => {
    const result = createAppointmentNote({
      caseId: 'case-1',
      date: '2026-12-28',
      event: 'Registrar confirmed appointment slot',
      status: 'booked',
    });
    expect(result.ok).toBe(true);
    expect(createAppointmentNote({
      caseId: 'case-1',
      date: '2026-12-28',
      event: 'Partner name and passport number',
    }).ok).toBe(false);
  });
});
