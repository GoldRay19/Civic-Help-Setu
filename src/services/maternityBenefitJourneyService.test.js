import { describe, expect, it } from 'vitest';
import {
  buildEmployerCommunicationTemplate,
  buildMaternityJourneyExport,
  getMaternityJourney,
  getSourceFreshness,
  validateJourneyDates
} from './maternityBenefitJourneyService';
import { MATERNITY_SOURCES } from '../data/maternityBenefitJourneyData';

describe('maternity benefit journey service', () => {
  it('keeps private employment and possible ESI guidance distinct', () => {
    const privatePath = getMaternityJourney({ employmentCategory: 'private_employee', stateOrUt: 'Kerala' });
    const esiPath = getMaternityJourney({ employmentCategory: 'esi_possible', stateOrUt: 'Kerala' });

    expect(privatePath.employment.sourceIds).toContain('maternity-benefit-act');
    expect(privatePath.sources.map((source) => source.id)).toContain('maternity-benefit-act');
    expect(esiPath.sources.map((source) => source.id)).toContain('esic-standard-note');
    expect(esiPath.employment.text).toMatch(/cannot decide coverage/i);
  });

  it('uses a separate public-service pathway without generalising central rules', () => {
    const journey = getMaternityJourney({ employmentCategory: 'public_employee', stateOrUt: 'Punjab' });

    expect(journey.employment.heading).toMatch(/public employment/i);
    expect(journey.sources.map((source) => source.id)).toContain('ccs-leave-rules');
    expect(journey.employment.text).toMatch(/State, local, PSU/i);
  });

  it('routes informal work toward scheme and public health confirmation', () => {
    const journey = getMaternityJourney({ employmentCategory: 'informal_worker', stateOrUt: 'Bihar' });

    expect(journey.employment.sourceIds).toContain('pmmvy');
    expect(journey.employment.sourceIds).toContain('jsy');
    expect(journey.employment.text).toMatch(/no scheme eligibility is determined/i);
    expect(journey.stateContext.status).toBe('check-local-implementation');
  });

  it('marks special state contexts as confirmation-required and includes legacy Telangana provenance only for Telangana', () => {
    const telangana = getMaternityJourney({ employmentCategory: 'informal_worker', stateOrUt: 'Telangana' });
    const odisha = getMaternityJourney({ employmentCategory: 'informal_worker', stateOrUt: 'Odisha' });

    expect(telangana.stateContext.status).toBe('confirmation-required');
    expect(telangana.sources.map((source) => source.id)).toContain('telangana-kcr-kit-legacy');
    expect(odisha.stateContext.status).toBe('confirmation-required');
    expect(odisha.sources.map((source) => source.id)).not.toContain('telangana-kcr-kit-legacy');
    expect(telangana.stateContext.message).toMatch(/confirm the active route/i);
  });

  it('flags historical, stale, and missing source metadata', () => {
    const historical = MATERNITY_SOURCES.find((source) => source.id === 'telangana-kcr-kit-legacy');
    expect(getSourceFreshness(historical, '2026-12-24')).toBe('needs-review');
    expect(getSourceFreshness({ lastVerifiedAt: '2025-01-01', reviewIntervalDays: 90 }, '2026-12-24')).toBe('stale');
    expect(getSourceFreshness({ lastVerifiedAt: null }, '2026-12-24')).toBe('unknown');
  });

  it('provides provenance fields and official HTTPS links for every tracked source', () => {
    MATERNITY_SOURCES.forEach((source) => {
      expect(source.authority).toBeTruthy();
      expect(source.jurisdiction).toBeTruthy();
      expect(source.lastVerifiedAt).toBe('2026-12-24');
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.publishedDate === null || /^\d{4}-\d{2}-\d{2}$/.test(source.publishedDate)).toBe(true);
      expect(source.effectiveDate === null || /^\d{4}-\d{2}-\d{2}$/.test(source.effectiveDate)).toBe(true);
    });
  });

  it('falls back to an explicit review route for missing or unknown categories', () => {
    const journey = getMaternityJourney({ employmentCategory: 'not-a-category', stateOrUt: '' });

    expect(journey.employment.heading).toMatch(/clarify the route/i);
    expect(journey.stateContext.status).toBe('not-selected');
    expect(journey.stateContext.message).toMatch(/no State-specific eligibility/i);
  });

  it('rejects invalid calendar dates, including normalized impossible dates', () => {
    expect(validateJourneyDates({ application: '2026-12-24', grievance: '' })).toEqual({});
    expect(validateJourneyDates({ application: '2026-02-30' })).toHaveProperty('application');
    expect(validateJourneyDates({ response: '24-12-2026' })).toHaveProperty('response');
  });

  it('creates a neutral editable template with no automatic entitlement assertion', () => {
    const template = buildEmployerCommunicationTemplate({ topic: 'return-to-work process' });

    expect(template).toContain('which current workplace policy');
    expect(template).toContain('return-to-work process');
    expect(template).not.toMatch(/I am entitled|you must approve/i);
  });

  it('exports user dates and source provenance without claiming submission or eligibility', () => {
    const output = buildMaternityJourneyExport({
      employmentCategory: 'informal_worker',
      stateOrUt: 'Tamil Nadu',
      dates: { application: '2026-12-01', employerResponse: '', grievance: '' },
      notes: 'Ask which office handles the current process',
      timeline: [{ date: '2026-12-02', text: 'Asked for current checklist' }],
      checklist: { 0: true }
    });

    expect(output).toContain('State or Union Territory selected: Tamil Nadu');
    expect(output).toContain('last verified: 2026-12-24');
    expect(output).toContain('https://www.wcd.gov.in/women/pradhan-mantri-matru-vandana-yojna');
    expect(output).toContain('not an application, legal opinion, eligibility decision');
    expect(output).not.toContain('submission confirmed');
  });
});
