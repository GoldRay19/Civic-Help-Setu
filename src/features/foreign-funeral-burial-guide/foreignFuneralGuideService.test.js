import { describe, expect, it } from 'vitest';
import {
  buildConsularInquiryDraft,
  buildFuneralJourney,
  DISPOSITION_OPTIONS,
  filterFuneralSources,
  FUNERAL_DESTINATIONS,
  FUNERAL_OFFICIAL_SOURCES,
  getFuneralAuthorityQuestions,
  getFuneralCostNotice,
  getFuneralDocumentChecklist,
  getFuneralDestination,
  getFuneralPrivacyNotice,
  getFuneralSafetyNotice,
  getFuneralSourceFreshness,
} from './foreignFuneralGuideService';

describe('destination and official consular sources', () => {
  it('covers UK, Canada, US, Singapore and other jurisdictions', () => {
    expect(FUNERAL_DESTINATIONS.map((item) => item.id)).toEqual(['uk', 'canada', 'us', 'singapore', 'other']);
    expect(getFuneralDestination('canada').label).toBe('Canada');
    expect(getFuneralDestination('unknown')).toBeNull();
  });

  it('includes Indian Mission directory and Indian government death-abroad guidance', () => {
    expect(FUNERAL_OFFICIAL_SOURCES.some((item) => item.id === 'india-mea-missions')).toBe(true);
    expect(FUNERAL_OFFICIAL_SOURCES.some((item) => item.id === 'india-parliament-mea')).toBe(true);
  });

  it('filters country-specific sources and retains general Indian Mission links', () => {
    const canada = filterFuneralSources('canada');
    expect(canada.some((item) => item.destinationId === 'canada')).toBe(true);
    expect(canada.some((item) => item.id === 'india-mea-missions')).toBe(true);
    expect(filterFuneralSources('other').map((item) => item.id)).toEqual(['india-mea-missions', 'india-mea-consular', 'india-parliament-mea']);
  });

  it('keeps official scope and practical guidance distinct', () => {
    for (const source of FUNERAL_OFFICIAL_SOURCES) {
      expect(source.url.startsWith('https://')).toBe(true);
      expect(source.officialScope.length).toBeGreaterThan(10);
      expect(source.practicalNote.length).toBeGreaterThan(10);
      expect(source.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('calculates source freshness for recent and stale references', () => {
    const source = FUNERAL_OFFICIAL_SOURCES[0];
    expect(getFuneralSourceFreshness(source, '2026-12-28').state).toBe('recent');
    expect(getFuneralSourceFreshness(source, '2027-04-01').state).toBe('review-soon');
    expect(getFuneralSourceFreshness(source, '2028-01-01').state).toBe('outdated');
    expect(getFuneralSourceFreshness({}).state).toBe('unverified');
  });
});

describe('burial, cremation and repatriation decision support', () => {
  it('generates distinct checklists for local burial, local cremation and repatriation', () => {
    const common = { destinationId: 'uk', relationshipRole: 'next-of-kin' };
    const burial = buildFuneralJourney({ ...common, disposition: 'local-burial' });
    const cremation = buildFuneralJourney({ ...common, disposition: 'local-cremation' });
    const body = buildFuneralJourney({ ...common, disposition: 'repatriate-body' });
    const ashes = buildFuneralJourney({ ...common, disposition: 'repatriate-ashes' });
    expect(burial.journey.steps.join(' ')).toContain('cemetery');
    expect(cremation.journey.steps.join(' ')).toContain('crematorium');
    expect(body.journey.steps.join(' ')).toContain('embalming');
    expect(ashes.journey.steps.join(' ')).toContain('cremation certificate');
  });

  it('provides an undecided path without forcing a family choice', () => {
    const result = buildFuneralJourney({ destinationId: 'canada', disposition: 'undecided', relationshipRole: 'friend-support' });
    expect(result.ok).toBe(true);
    expect(result.journey.steps.join(' ')).toContain('explain local burial');
  });

  it('requires jurisdiction, disposition and coordination role', () => {
    expect(buildFuneralJourney({}).ok).toBe(false);
    expect(buildFuneralJourney({ destinationId: 'uk', disposition: 'unknown', relationshipRole: 'next-of-kin' }).ok).toBe(false);
  });

  it('provides document lists specific to the chosen disposition', () => {
    expect(getFuneralDocumentChecklist('local-burial').join(' ')).toContain('burial permit');
    expect(getFuneralDocumentChecklist('local-cremation').join(' ')).toContain('cremation certificate');
    expect(getFuneralDocumentChecklist('repatriate-body').join(' ')).toContain('embalming');
    expect(getFuneralDocumentChecklist('repatriate-ashes').join(' ')).toContain('airline');
  });

  it('prepares a consular inquiry without sending it', () => {
    const result = buildConsularInquiryDraft({
      destinationId: 'singapore',
      disposition: 'undecided',
      question: 'Please confirm the current document checklist and whether a Mission NOC is needed.',
    });
    expect(result.ok).toBe(true);
    expect(result.draft).toContain('Request for consular guidance');
    expect(result.draft).toContain('Singapore');
  });

  it('rejects empty and identifying consular inquiry text', () => {
    expect(buildConsularInquiryDraft({ destinationId: 'uk', question: '' }).ok).toBe(false);
    expect(buildConsularInquiryDraft({ destinationId: 'uk', question: 'Call 9876543210' }).ok).toBe(false);
  });
});

describe('safety, privacy and cost disclosures', () => {
  it('warns about police, medical examiner and coroner instructions', () => {
    expect(getFuneralSafetyNotice()).toContain('do not move remains');
    expect(getFuneralSafetyNotice()).toContain('coroner');
  });

  it('warns against entering private identity and medical records', () => {
    expect(getFuneralPrivacyNotice()).toContain('passport numbers');
    expect(getFuneralPrivacyNotice()).toContain('medical records');
  });

  it('does not invent funeral, repatriation or airline fees', () => {
    expect(getFuneralCostNotice()).toContain('vary by country');
    expect(getFuneralCostNotice()).toContain('itemised quotation');
  });

  it('provides core authority questions and all disposition options', () => {
    expect(getFuneralAuthorityQuestions().length).toBeGreaterThan(5);
    expect(DISPOSITION_OPTIONS.map((item) => item.id)).toEqual(expect.arrayContaining([
      'local-burial', 'local-cremation', 'repatriate-body', 'repatriate-ashes', 'undecided',
    ]));
  });
});
