import { describe, expect, it } from 'vitest';
import {
  buildEnvironmentalReportDraft,
  ENVIRONMENTAL_DESTINATIONS,
  ENVIRONMENTAL_ROUTES,
  filterEnvironmentalRoutes,
  getEnvironmentalDestination,
  getEnvironmentalEmptyState,
  getEnvironmentalEvidenceChecklist,
  getEnvironmentalPrivacyNotice,
  getEnvironmentalSafetyNotice,
  getEnvironmentalSourceFreshness,
  INCIDENT_TYPES,
  validateEnvironmentalFilters,
} from './environmentalHarmReportingService';

describe('environmental reporting destination and incident filters', () => {
  it('covers Ontario, New York and England jurisdictions', () => {
    expect(ENVIRONMENTAL_DESTINATIONS.map((item) => item.id)).toEqual(['ontario-ca', 'new-york-us', 'england-uk']);
    expect(getEnvironmentalDestination('england-uk').jurisdiction).toContain('England');
    expect(getEnvironmentalDestination('unknown')).toBeNull();
  });

  it('filters reporting routes by jurisdiction and incident category', () => {
    expect(filterEnvironmentalRoutes({ destinationId: 'ontario-ca' }).every((item) => item.destinationId === 'ontario-ca')).toBe(true);
    expect(filterEnvironmentalRoutes({ incidentType: 'water' }).length).toBeGreaterThan(0);
    expect(filterEnvironmentalRoutes({ destinationId: 'new-york-us', incidentType: 'illegal-dumping' }).map((item) => item.id)).toContain('nyc-illegal-dumping');
  });

  it('searches by authority and service name', () => {
    expect(filterEnvironmentalRoutes({ query: 'Environment Agency' }).map((item) => item.id)).toContain('england-environment-agency');
    expect(filterEnvironmentalRoutes({ query: 'DSNY' }).map((item) => item.id)).toContain('nyc-illegal-dumping');
  });

  it('validates jurisdiction and incident type filters', () => {
    expect(validateEnvironmentalFilters({ destinationId: 'ontario-ca', incidentType: 'water' }).ok).toBe(true);
    expect(validateEnvironmentalFilters({ destinationId: 'mars', incidentType: 'all' }).ok).toBe(false);
    expect(validateEnvironmentalFilters({ destinationId: 'all', incidentType: 'unknown' }).ok).toBe(false);
  });

  it('returns a safe empty-result explanation', () => {
    expect(getEnvironmentalEmptyState().message).toContain('does not mean');
    expect(filterEnvironmentalRoutes({ query: 'no such agency' })).toEqual([]);
  });
});

describe('official authority guidance and freshness', () => {
  it('includes official source, jurisdiction, official instructions and general guidance', () => {
    for (const route of ENVIRONMENTAL_ROUTES) {
      expect(route.sourceUrl.startsWith('https://')).toBe(true);
      expect(route.jurisdiction).toBeTruthy();
      expect(route.officialGuidance.length).toBeGreaterThan(0);
      expect(route.generalGuidance.length).toBeGreaterThan(0);
      expect(route.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('separates public Ontario reporting from responsible-party spill duties', () => {
    const route = ENVIRONMENTAL_ROUTES.find((item) => item.id === 'ontario-pollution');
    expect(route.caution).toContain('legal reporting obligations');
    expect(route.officialGuidance.join(' ')).toContain('public reporting hotline');
  });

  it('includes distinct New York State and NYC routes for dumping and waterway pollution', () => {
    expect(ENVIRONMENTAL_ROUTES.find((item) => item.id === 'nyc-illegal-dumping').jurisdiction).toContain('New York City');
    expect(ENVIRONMENTAL_ROUTES.find((item) => item.id === 'nyc-waterway').jurisdiction).toContain('New York City');
    expect(ENVIRONMENTAL_ROUTES.find((item) => item.id === 'ny-dec-violation').jurisdiction).toContain('New York State');
  });

  it('limits UK Government route to England and explains devolved-nation differences', () => {
    const route = ENVIRONMENTAL_ROUTES.find((item) => item.id === 'england-environment-agency');
    expect(route.caution).toContain('England');
    expect(route.officialGuidance.join(' ')).toContain('Wales, Scotland and Northern Ireland');
  });

  it('flags time-sensitive response and calculates stale-source status', () => {
    expect(ENVIRONMENTAL_ROUTES.every((item) => item.timeSensitive)).toBe(true);
    const route = ENVIRONMENTAL_ROUTES[0];
    expect(getEnvironmentalSourceFreshness(route, '2026-12-28').state).toBe('recent');
    expect(getEnvironmentalSourceFreshness(route, '2027-04-01').state).toBe('review-soon');
    expect(getEnvironmentalSourceFreshness(route, '2028-01-01').state).toBe('outdated');
    expect(getEnvironmentalSourceFreshness({}).state).toBe('unverified');
  });
});

describe('evidence preparation, report draft and safety', () => {
  it('builds a report draft from factual observations without submitting it', () => {
    const result = buildEnvironmentalReportDraft({
      incidentType: 'water',
      date: '2026-12-28',
      time: '10:30',
      location: 'public footpath beside the river',
      observations: 'Unusual oily sheen visible on the water surface.',
      ongoing: true,
    });
    expect(result.ok).toBe(true);
    expect(result.draft).toContain('Observed facts');
    expect(result.draft).toContain('Possibly ongoing');
  });

  it('rejects missing category, date, location and observation', () => {
    const result = buildEnvironmentalReportDraft({});
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects contact details, identity numbers and excessive observations', () => {
    expect(buildEnvironmentalReportDraft({ incidentType: 'air', date: '2026-12-28', location: 'park', observations: 'Call 9876543210' }).ok).toBe(false);
    expect(buildEnvironmentalReportDraft({ incidentType: 'air', date: '2026-12-28', location: 'park', observations: 'x'.repeat(601) }).ok).toBe(false);
  });

  it('provides a practical safe evidence checklist', () => {
    const checklist = getEnvironmentalEvidenceChecklist();
    expect(checklist.length).toBeGreaterThan(5);
    expect(checklist.join(' ')).toContain('Do not touch');
    expect(checklist.join(' ')).toContain('public place');
  });

  it('communicates safety and privacy limitations', () => {
    expect(getEnvironmentalSafetyNotice()).toContain('Do not enter contaminated areas');
    expect(getEnvironmentalPrivacyNotice()).toContain('passport number');
  });

  it('includes all incident categories requested by the issue', () => {
    expect(INCIDENT_TYPES.map((item) => item.id)).toEqual(expect.arrayContaining([
      'air', 'water', 'land', 'illegal-dumping', 'wildlife', 'noise', 'other',
    ]));
  });
});
