import { describe, expect, it } from 'vitest';
import {
  ANIMAL_TRAVEL_TYPES,
  buildAirlineRequestDraft,
  buildServiceAnimalJourney,
  getServiceAnimalChecklist,
  getServiceAnimalPrivacyNotice,
  getServiceAnimalSafetyNotice,
  getServiceAnimalSourceFreshness,
  getServiceAnimalSources,
  getTravelDestination,
  SERVICE_ANIMAL_SOURCES,
  TRAVEL_DESTINATIONS,
  TRAVEL_MODES,
} from './serviceAnimalTravelService';

describe('destination and official service-animal source catalogue', () => {
  it('covers the US, Great Britain, Canada, Singapore and India return journey', () => {
    expect(TRAVEL_DESTINATIONS.map((item) => item.id)).toEqual(['us', 'uk', 'canada', 'singapore', 'india']);
    expect(getTravelDestination('india').label).toContain('India');
    expect(getTravelDestination('unknown')).toBeNull();
  });

  it('provides distinct airline accommodation and animal-health sources', () => {
    expect(getServiceAnimalSources('us').map((item) => item.id)).toContain('us-dot-service-animals');
    expect(getServiceAnimalSources('us').map((item) => item.id)).toContain('us-cdc-dogs');
    expect(getServiceAnimalSources('canada').map((item) => item.id)).toContain('canada-cta');
    expect(getServiceAnimalSources('canada').map((item) => item.id)).toContain('canada-cfia');
  });

  it('includes Indian AQCS requirements for the return journey', () => {
    const source = getServiceAnimalSources('india')[0];
    expect(source.id).toBe('india-aqcs');
    expect(source.officialScope).toContain('animal imports');
    expect(source.keyChecks.join(' ')).toContain('return journey');
  });

  it('keeps official scope, key checks and verification date on every source', () => {
    for (const source of SERVICE_ANIMAL_SOURCES) {
      expect(source.url.startsWith('https://')).toBe(true);
      expect(source.officialScope.length).toBeGreaterThan(10);
      expect(source.keyChecks.length).toBeGreaterThan(0);
      expect(source.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('calculates source freshness for recent and outdated pages', () => {
    const source = SERVICE_ANIMAL_SOURCES[0];
    expect(getServiceAnimalSourceFreshness(source, '2026-12-28').state).toBe('recent');
    expect(getServiceAnimalSourceFreshness(source, '2027-04-01').state).toBe('review-soon');
    expect(getServiceAnimalSourceFreshness(source, '2028-01-01').state).toBe('outdated');
    expect(getServiceAnimalSourceFreshness({}).state).toBe('unverified');
  });
});

describe('service animal travel preparation', () => {
  it('builds a journey with separate airline and border clearance steps', () => {
    const result = buildServiceAnimalJourney({
      destinationId: 'us',
      animalType: 'trained-service-dog',
      travelMode: 'air',
    });
    expect(result.ok).toBe(true);
    expect(result.journey.steps.join(' ')).toContain('airline');
    expect(result.journey.steps.join(' ')).toContain('animal-health import rules');
    expect(result.journey.notice).toContain('does not certify');
  });

  it('requires destination, animal category and travel mode', () => {
    expect(buildServiceAnimalJourney({}).ok).toBe(false);
    expect(buildServiceAnimalJourney({ destinationId: 'uk', animalType: 'trained-service-dog', travelMode: 'spaceship' }).ok).toBe(false);
  });

  it('distinguishes trained service dogs, guide dogs, hearing dogs, ESAs and pets', () => {
    expect(ANIMAL_TRAVEL_TYPES.map((item) => item.id)).toEqual(expect.arrayContaining([
      'trained-service-dog', 'guide-dog', 'hearing-dog', 'other-assistance-dog',
      'emotional-support-animal', 'pet',
    ]));
  });

  it('supports air, land and multi-mode journeys', () => {
    expect(TRAVEL_MODES.map((item) => item.id)).toEqual(['air', 'land', 'multiple']);
  });

  it('builds an airline inquiry without a booking reference or sensitive details', () => {
    const result = buildAirlineRequestDraft({
      destinationId: 'uk',
      animalType: 'guide-dog',
      route: 'Delhi to London via Dubai',
    });
    expect(result.ok).toBe(true);
    expect(result.draft).toContain('guide dog');
    expect(result.draft).toContain('submission deadline');
    expect(result.draft).toContain('animal-health entry requirements');
  });

  it('rejects missing routes and booking-reference-like values', () => {
    expect(buildAirlineRequestDraft({ destinationId: 'us', animalType: 'pet', route: '' }).ok).toBe(false);
    expect(buildAirlineRequestDraft({ destinationId: 'us', animalType: 'pet', route: 'Booking 123456789' }).ok).toBe(false);
  });
});

describe('pre-departure checklist, safety and privacy', () => {
  it('covers airline, transit, destination and airport steps', () => {
    const checklist = getServiceAnimalChecklist();
    expect(checklist.length).toBeGreaterThan(6);
    expect(checklist.join(' ')).toContain('transit');
    expect(checklist.join(' ')).toContain('relief arrangements');
    expect(checklist.join(' ')).toContain('import permit');
  });

  it('warns that carrier approval is separate from animal-health clearance', () => {
    expect(getServiceAnimalSafetyNotice()).toContain('not an animal-health import permit');
  });

  it('warns against entering diagnosis, passport and booking details', () => {
    expect(getServiceAnimalPrivacyNotice()).toContain('diagnosis details');
    expect(getServiceAnimalPrivacyNotice()).toContain('booking references');
  });
});
