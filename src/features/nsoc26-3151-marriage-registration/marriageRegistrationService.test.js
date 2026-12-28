import { describe, expect, it } from 'vitest';
import {
  buildMarriageChecklist,
  createAppointmentNote,
  createPreparationCase,
  getMarriageSourceState,
  MARRIAGE_PATHWAYS,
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
