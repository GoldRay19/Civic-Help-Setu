import { describe, expect, it } from 'vitest';
import {
  ACCESS_NEEDS,
  ACCESS_SERVICES,
  buildAccessibleJourney,
  buildAssistanceRequestDraft,
  filterAccessServices,
  getAccessPrivacyNotice,
  getAccessScopeNotice,
  getAccessSourceFreshness,
  getTransportDestination,
  TRANSPORT_DESTINATIONS,
  TRANSPORT_MODES,
} from './foreignPublicTransportAccessService';

describe('accessible transport destinations and service filters', () => {
  it('covers London, Toronto, New York City and Singapore', () => {
    expect(TRANSPORT_DESTINATIONS.map((item) => item.id)).toEqual(['london-uk', 'toronto-ca', 'nyc-us', 'singapore']);
    expect(getTransportDestination('singapore').country).toBe('Singapore');
    expect(getTransportDestination('unknown')).toBeNull();
  });

  it('filters services by destination, access need and transport mode', () => {
    expect(filterAccessServices({ destinationId: 'london-uk' }).every((item) => item.destinationId === 'london-uk')).toBe(true);
    expect(filterAccessServices({ need: 'wheelchair' }).length).toBeGreaterThan(0);
    expect(filterAccessServices({ destinationId: 'toronto-ca', mode: 'paratransit' }).map((item) => item.id)).toContain('ttc-wheeltrans');
    expect(filterAccessServices({ destinationId: 'singapore', need: 'visual' }).map((item) => item.id)).toContain('singapore-lta-inclusive');
  });

  it('searches provider and service names', () => {
    expect(filterAccessServices({ query: 'Wheel-Trans' }).map((item) => item.id)).toContain('ttc-wheeltrans');
    expect(filterAccessServices({ query: 'Access-A-Ride' }).map((item) => item.id)).toContain('mta-access-a-ride');
  });

  it('keeps official guidance and practical guidance separate', () => {
    for (const service of ACCESS_SERVICES) {
      expect(service.sourceUrl.startsWith('https://')).toBe(true);
      expect(service.officialGuidance.length).toBeGreaterThan(0);
      expect(service.practicalGuidance.length).toBeGreaterThan(0);
      expect(service.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('flags current access and booking information for review as it ages', () => {
    const service = ACCESS_SERVICES[0];
    expect(getAccessSourceFreshness(service, '2026-12-28').state).toBe('recent');
    expect(getAccessSourceFreshness(service, '2027-04-01').state).toBe('review-soon');
    expect(getAccessSourceFreshness(service, '2028-01-01').state).toBe('outdated');
    expect(getAccessSourceFreshness({}).state).toBe('unverified');
  });
});

describe('accessible trip preparation and assistance request', () => {
  it('creates a route checklist without claiming to calculate a live accessible route', () => {
    const result = buildAccessibleJourney({
      destinationId: 'london-uk',
      need: 'wheelchair',
      mode: 'rail',
      start: 'King’s Cross',
      end: 'Westminster',
    });
    expect(result.ok).toBe(true);
    expect(result.request.steps.join(' ')).toContain('lift');
    expect(result.request.steps.join(' ')).toContain('disruption');
    expect(result.request.status).toBe('planning-only-not-a-booking');
  });

  it('requires destination, access need, mode and start / end', () => {
    expect(buildAccessibleJourney({}).ok).toBe(false);
    expect(buildAccessibleJourney({ destinationId: 'london-uk', need: 'unknown', mode: 'rail', start: 'A', end: 'B' }).ok).toBe(false);
  });

  it('builds an operator assistance request with no personal data', () => {
    const result = buildAssistanceRequestDraft({
      destinationId: 'toronto-ca',
      request: 'Please confirm visitor eligibility and whether advance booking is required.',
    });
    expect(result.ok).toBe(true);
    expect(result.draft).toContain('Toronto');
    expect(result.draft).toContain('advance booking');
  });

  it('rejects empty requests, booking references and contact details', () => {
    expect(buildAssistanceRequestDraft({ destinationId: 'us', request: '' }).ok).toBe(false);
    expect(buildAssistanceRequestDraft({ destinationId: 'us', request: 'Booking 123456789' }).ok).toBe(false);
    expect(buildAssistanceRequestDraft({ destinationId: 'us', request: 'Contact rider@example.com' }).ok).toBe(false);
  });

  it('includes all access need and transport mode options', () => {
    expect(ACCESS_NEEDS.map((item) => item.id)).toEqual(expect.arrayContaining([
      'wheelchair', 'visual', 'hearing', 'cognitive', 'temporary', 'general',
    ]));
    expect(TRANSPORT_MODES.map((item) => item.id)).toEqual(['rail', 'bus', 'paratransit', 'multi']);
  });

  it('communicates privacy and limited city coverage', () => {
    expect(getAccessPrivacyNotice()).toContain('diagnosis details');
    expect(getAccessScopeNotice()).toContain('London, Toronto, New York City and Singapore');
  });
});
