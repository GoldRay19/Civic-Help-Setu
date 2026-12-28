import { describe, expect, it } from 'vitest';
import {
  createWasteReportNote,
  filterWasteServices,
  getWasteDestination,
  getWasteEmptyState,
  getWasteErrorState,
  getWasteEvidenceChecklist,
  getWasteLoadingState,
  getWastePrivacyNotice,
  getWasteService,
  getWasteSourceFreshness,
  validateWasteFilters,
  WASTE_CATEGORIES,
  WASTE_DESTINATIONS,
  WASTE_GENERAL_SOURCES,
  WASTE_SERVICES,
} from './foreignMunicipalWasteService';

describe('municipal waste destination and category filters', () => {
  it('provides Toronto and New York City as explicit service jurisdictions', () => {
    expect(WASTE_DESTINATIONS.map((item) => item.id)).toEqual(['toronto-ca', 'new-york-us']);
    expect(getWasteDestination('toronto-ca').country).toBe('Canada');
    expect(getWasteDestination('new-york-us').country).toBe('United States');
    expect(getWasteDestination('unknown')).toBeNull();
  });

  it('filters by destination and waste category', () => {
    expect(filterWasteServices({ destinationId: 'toronto-ca' }).every((item) => item.destinationId === 'toronto-ca')).toBe(true);
    expect(filterWasteServices({ category: 'bulky' }).every((item) => item.category.includes('bulky'))).toBe(true);
    expect(filterWasteServices({ destinationId: 'new-york-us', category: 'illegal-dumping' }).map((item) => item.id)).toContain('nyc-report');
  });

  it('supports text search for provider, service and jurisdiction', () => {
    expect(filterWasteServices({ query: 'Circular Materials' }).map((item) => item.id)).toContain('toronto-household');
    expect(filterWasteServices({ query: 'DSNY' }).length).toBeGreaterThan(0);
  });

  it('validates destination and category choices', () => {
    expect(validateWasteFilters({ destinationId: 'toronto-ca', category: 'bulky' }).ok).toBe(true);
    expect(validateWasteFilters({ destinationId: 'unknown', category: 'all' }).ok).toBe(false);
    expect(validateWasteFilters({ destinationId: 'all', category: 'unknown' }).ok).toBe(false);
  });

  it('returns a useful empty state without implying that a service is unavailable', () => {
    expect(filterWasteServices({ query: 'made-up category' })).toEqual([]);
    expect(getWasteEmptyState({ destinationId: 'all' }).message).toContain('does not mean');
    expect(getWasteEmptyState({ destinationId: 'unknown' }).title).toContain('not listed');
  });
});

describe('official municipal source and policy changes', () => {
  it('keeps municipal guidance separate from general practical guidance', () => {
    for (const service of WASTE_SERVICES) {
      expect(service.officialGuidance.length).toBeGreaterThan(0);
      expect(service.generalGuidance.length).toBeGreaterThan(0);
      expect(service.sourceUrl.startsWith('https://')).toBe(true);
      expect(service.jurisdiction).toBeTruthy();
      expect(service.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('highlights Toronto residential recycling responsibility change in 2026', () => {
    const service = getWasteService('toronto-household');
    expect(service.importantChange).toContain('Circular Materials');
    expect(service.officialGuidance.join(' ')).toContain('January 1, 2026');
    expect(service.nextSteps.some((item) => item.url.includes('circularmaterials.ca'))).toBe(true);
  });

  it('does not claim NYC large-item pickup appointments are available', () => {
    const service = getWasteService('nyc-bulk');
    expect(service.importantChange).toContain('appointments are no longer offered');
    expect(service.officialGuidance.join(' ')).toContain('no longer offered');
  });

  it('flags collection rules, fees and schedules as time-sensitive', () => {
    expect(WASTE_SERVICES.every((item) => item.timeSensitive)).toBe(true);
    expect(WASTE_SERVICES.every((item) => item.timeSensitiveReason.length > 10)).toBe(true);
  });

  it('calculates source freshness for recent and stale pages', () => {
    expect(getWasteSourceFreshness(getWasteService('toronto-household'), '2026-12-28').state).toBe('recent');
    expect(getWasteSourceFreshness(getWasteService('toronto-household'), '2027-04-01').state).toBe('review-soon');
    expect(getWasteSourceFreshness(getWasteService('toronto-household'), '2028-01-01').state).toBe('outdated');
    expect(getWasteSourceFreshness({}).state).toBe('unverified');
  });

  it('contains official municipal reporting and discovery sources', () => {
    expect(WASTE_GENERAL_SOURCES.length).toBeGreaterThanOrEqual(3);
    expect(WASTE_GENERAL_SOURCES.every((item) => item.url.startsWith('https://'))).toBe(true);
  });
});

describe('evidence preparation, privacy and resilient states', () => {
  it('provides safe evidence preparation guidance', () => {
    const checklist = getWasteEvidenceChecklist();
    expect(checklist.length).toBeGreaterThan(4);
    expect(checklist.join(' ')).toContain('Do not touch unknown chemicals');
    expect(checklist.join(' ')).toContain('service request reference');
  });

  it('creates a private draft report note without submitting it', () => {
    const result = createWasteReportNote({ serviceId: 'nyc-report', issue: 'Missed collection at public street corner.' }, () => 'draft-1');
    expect(result.ok).toBe(true);
    expect(result.record.id).toBe('draft-1');
    expect(result.record.status).toBe('private-draft-not-submitted');
  });

  it('rejects identity numbers, contact details and overlong report notes', () => {
    expect(createWasteReportNote({ serviceId: 'nyc-report', issue: 'Phone 9876543210' }).ok).toBe(false);
    expect(createWasteReportNote({ serviceId: 'nyc-report', issue: 'email resident@example.com' }).ok).toBe(false);
    expect(createWasteReportNote({ serviceId: 'nyc-report', issue: 'x'.repeat(241) }).ok).toBe(false);
    expect(createWasteReportNote({ serviceId: 'unknown', issue: 'Overflowing bin' }).ok).toBe(false);
  });

  it('provides loading, error and privacy states', () => {
    expect(getWasteLoadingState().title).toContain('Loading');
    expect(getWasteErrorState('offline').message).toBe('offline');
    expect(getWastePrivacyNotice()).toContain('passport numbers');
  });

  it('provides all requested waste category filters', () => {
    expect(WASTE_CATEGORIES.map((item) => item.id)).toEqual(expect.arrayContaining([
      'household', 'recycling', 'organics', 'bulky', 'hazardous',
      'electronics', 'construction', 'missed-pickup', 'illegal-dumping',
    ]));
  });
});
