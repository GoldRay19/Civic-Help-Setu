import { describe, expect, it } from 'vitest';
import {
  ANIMAL_CASE_TYPES,
  ANIMAL_DESTINATIONS,
  ANIMAL_SERVICES,
  buildLostPetReportDraft,
  filterAnimalServices,
  getAnimalCrossBorderChecklist,
  getAnimalDestination,
  getAnimalEmptyState,
  getAnimalPrivacyNotice,
  getAnimalSafetyNotice,
  getAnimalService,
  getAnimalSourceFreshness,
  validateAnimalFilters,
  CROSS_BORDER_TRAVEL_SOURCES,
} from './animalWelfareDirectoryService';

describe('animal welfare destination and case filters', () => {
  it('covers selected Canada, United States and England jurisdictions', () => {
    expect(ANIMAL_DESTINATIONS.map((item) => item.id)).toEqual([
      'toronto-ca', 'new-york-us', 'england-uk', 'british-columbia-ca',
    ]);
    expect(getAnimalDestination('england-uk').country).toBe('United Kingdom');
    expect(getAnimalDestination('unknown')).toBeNull();
  });

  it('filters by destination and lost / found / welfare case type', () => {
    expect(filterAnimalServices({ destinationId: 'toronto-ca' }).every((item) => item.destinationId === 'toronto-ca')).toBe(true);
    expect(filterAnimalServices({ caseType: 'lost-owned-pet' }).length).toBeGreaterThan(0);
    expect(filterAnimalServices({ caseType: 'cruelty-neglect' }).map((item) => item.id)).toContain('ontario-animal-welfare');
  });

  it('supports provider and jurisdiction search', () => {
    expect(filterAnimalServices({ query: 'Toronto Animal Services' }).map((item) => item.id)).toContain('toronto-lost-found');
    expect(filterAnimalServices({ query: 'England' }).map((item) => item.id)).toContain('england-stray-dogs');
  });

  it('validates listed destination and case type', () => {
    expect(validateAnimalFilters({ destinationId: 'toronto-ca', caseType: 'found-pet' }).ok).toBe(true);
    expect(validateAnimalFilters({ destinationId: 'unknown', caseType: 'all' }).ok).toBe(false);
    expect(validateAnimalFilters({ destinationId: 'all', caseType: 'other' }).ok).toBe(false);
  });

  it('provides a no-results message without claiming there is no local animal service', () => {
    expect(getAnimalEmptyState().message).toContain('does not mean');
    expect(filterAnimalServices({ query: 'not a real authority' })).toEqual([]);
  });
});

describe('official animal authority records', () => {
  it('keeps source URL, jurisdiction, official steps and practical guidance on every entry', () => {
    for (const service of ANIMAL_SERVICES) {
      expect(service.sourceUrl.startsWith('https://')).toBe(true);
      expect(service.jurisdiction).toBeTruthy();
      expect(service.officialGuidance.length).toBeGreaterThan(0);
      expect(service.generalGuidance.length).toBeGreaterThan(0);
      expect(service.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('distinguishes England local authority stray-dog duties from police theft reports', () => {
    const service = getAnimalService('england-stray-dogs');
    expect(service.officialGuidance.join(' ')).toContain('local authorities');
    expect(service.officialGuidance.join(' ')).toContain('police');
    expect(service.safetyNotice).toContain('England');
  });

  it('contains safe handling instructions for injured or aggressive animals', () => {
    expect(getAnimalSafetyNotice()).toContain('Do not chase');
    expect(getAnimalService('nyc-lost-found').safetyNotice).toContain('aggressive');
    expect(getAnimalService('ontario-animal-welfare').safetyNotice).toContain('trained responders');
  });

  it('flags shelter intake and local animal records as time-sensitive', () => {
    expect(ANIMAL_SERVICES.every((item) => item.timeSensitive)).toBe(true);
    expect(ANIMAL_SERVICES.every((item) => item.timeSensitiveReason.length > 10)).toBe(true);
  });

  it('calculates source freshness and identifies stale listings', () => {
    const service = getAnimalService('toronto-lost-found');
    expect(getAnimalSourceFreshness(service, '2026-12-28').state).toBe('recent');
    expect(getAnimalSourceFreshness(service, '2027-04-01').state).toBe('review-soon');
    expect(getAnimalSourceFreshness(service, '2028-01-01').state).toBe('outdated');
    expect(getAnimalSourceFreshness({}).state).toBe('unverified');
  });
});

describe('cross-border preparation, privacy and draft builder', () => {
  it('provides cross-border reunification and animal transport checks', () => {
    const checklist = getAnimalCrossBorderChecklist();
    expect(checklist.length).toBeGreaterThan(5);
    expect(checklist.join(' ')).toContain('microchip registry');
    expect(checklist.join(' ')).toContain('import / export');
    expect(checklist.join(' ')).toContain('unverified person');
  });

  it('links to official UK, US and Canadian pet travel authorities', () => {
    expect(CROSS_BORDER_TRAVEL_SOURCES.map((item) => item.id)).toEqual(['uk-pet-travel', 'us-aphis', 'canada-cfia']);
    expect(CROSS_BORDER_TRAVEL_SOURCES.every((item) => item.url.startsWith('https://'))).toBe(true);
  });

  it('builds a plain-language lost pet report without private identifiers', () => {
    const result = buildLostPetReportDraft({
      animalType: 'Dog',
      lastSeenArea: 'near a public park',
      description: 'Medium brown dog with a white chest.',
    });
    expect(result.ok).toBe(true);
    expect(result.draft).toContain('General last-seen area');
    expect(result.draft).toContain('proof of ownership');
  });

  it('rejects missing location, personal contact data and excessive descriptions', () => {
    expect(buildLostPetReportDraft({ animalType: 'Dog', lastSeenArea: '', description: '' }).ok).toBe(false);
    expect(buildLostPetReportDraft({ animalType: 'Cat', lastSeenArea: 'Downtown', description: 'Call 9876543210' }).ok).toBe(false);
    expect(buildLostPetReportDraft({ animalType: 'Cat', lastSeenArea: 'Downtown', description: 'x'.repeat(301) }).ok).toBe(false);
  });

  it('communicates privacy and safety limits', () => {
    expect(getAnimalPrivacyNotice()).toContain('full microchip IDs');
    expect(getAnimalSafetyNotice()).toContain('immediate danger');
  });

  it('defines all requested animal welfare case types', () => {
    expect(ANIMAL_CASE_TYPES.map((item) => item.id)).toEqual(expect.arrayContaining([
      'lost-owned-pet', 'found-pet', 'stray-dog', 'injured-animal', 'cruelty-neglect', 'cross-border',
    ]));
  });
});
