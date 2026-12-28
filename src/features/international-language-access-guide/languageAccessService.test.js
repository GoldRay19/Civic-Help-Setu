import { describe, expect, it } from 'vitest';
import {
  ACCESS_TYPES,
  buildInterpreterRequest,
  filterLanguageServices,
  getLanguageEmptyState,
  getLanguageErrorState,
  getLanguageEvidenceChecklist,
  getLanguageLoadingState,
  getLanguagePrivacyNotice,
  getLanguageScopeNotice,
  getLanguageService,
  getLanguageSourceFreshness,
  INTERPRETATION_MODES,
  LANGUAGE_ACCESS_SERVICES,
  SUPPORTED_LANGUAGE_EXAMPLES,
  validateLanguageFilters,
} from './languageAccessService';

describe('public service interpreter directory', () => {
  it('covers government, health, education, justice and complaint routes', () => {
    const types = LANGUAGE_ACCESS_SERVICES.flatMap((item) => item.type);
    for (const type of ['government', 'health', 'education', 'justice', 'complaint']) {
      expect(types).toContain(type);
    }
  });

  it('filters routes by jurisdiction and service type', () => {
    expect(filterLanguageServices({ city: 'New York City' }).every((item) => item.city === 'New York City')).toBe(true);
    expect(filterLanguageServices({ type: 'health' }).map((item) => item.id)).toContain('nyc-health');
    expect(filterLanguageServices({ type: 'justice' }).map((item) => item.id)).toContain('ny-courts');
  });

  it('supports case-insensitive provider search', () => {
    expect(filterLanguageServices({ query: 'PUBLIC SCHOOLS' }).map((item) => item.id)).toContain('nyc-public-schools');
    expect(filterLanguageServices({ query: 'court' }).map((item) => item.id)).toContain('ny-courts');
  });

  it('validates destination and type filters', () => {
    expect(validateLanguageFilters({ city: 'New York City', type: 'health' }).ok).toBe(true);
    expect(validateLanguageFilters({ city: 'London', type: 'all' }).ok).toBe(false);
    expect(validateLanguageFilters({ city: 'all', type: 'unknown' }).ok).toBe(false);
  });

  it('keeps source links, jurisdiction and official statements on every service record', () => {
    for (const service of LANGUAGE_ACCESS_SERVICES) {
      expect(service.sourceUrl.startsWith('https://')).toBe(true);
      expect(service.jurisdiction).toBeTruthy();
      expect(service.officialRequirements.length).toBeGreaterThan(0);
      expect(service.generalGuidance.length).toBeGreaterThan(0);
      expect(service.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe('request preparation and language modes', () => {
  it('builds a clear interpreter request with preferred language and dialect', () => {
    const result = buildInterpreterRequest({
      language: 'Punjabi',
      dialect: 'Majhi',
      mode: 'phone',
      serviceName: 'the city agency',
    });
    expect(result.ok).toBe(true);
    expect(result.message).toContain('Punjabi (Majhi)');
    expect(result.message).toContain('telephone interpretation');
    expect(result.message).toContain('the city agency');
  });

  it('rejects a missing language and unsupported interpretation mode', () => {
    expect(buildInterpreterRequest({ language: '' }).ok).toBe(false);
    expect(buildInterpreterRequest({ language: 'Hindi', mode: 'telepathy' }).ok).toBe(false);
  });

  it('supports spoken, video, sign-language and written translation options', () => {
    expect(INTERPRETATION_MODES.map((item) => item.id)).toEqual(expect.arrayContaining([
      'phone', 'in-person', 'video', 'sign-language', 'written-translation',
    ]));
  });

  it('includes South Asian language examples without claiming universal availability', () => {
    expect(SUPPORTED_LANGUAGE_EXAMPLES).toEqual(expect.arrayContaining(['Hindi', 'Bengali', 'Punjabi', 'Urdu', 'Tamil']));
  });
});

describe('source freshness, privacy and resilient states', () => {
  it('flags source freshness based on human review date', () => {
    const service = getLanguageService('nyc-city-agencies');
    expect(getLanguageSourceFreshness(service, '2026-12-28').state).toBe('recent');
    expect(getLanguageSourceFreshness(service, '2027-04-01').state).toBe('review-soon');
    expect(getLanguageSourceFreshness(service, '2028-01-01').state).toBe('outdated');
    expect(getLanguageSourceFreshness({}).state).toBe('unverified');
  });

  it('provides a practical request checklist for appointments and hearings', () => {
    const list = getLanguageEvidenceChecklist();
    expect(list.length).toBeGreaterThan(4);
    expect(list.join(' ')).toContain('dialect');
    expect(list.join(' ')).toContain('before the appointment');
  });

  it('communicates privacy and jurisdiction limitations', () => {
    expect(getLanguagePrivacyNotice()).toContain('passport number');
    expect(getLanguageScopeNotice()).toContain('New York City');
  });

  it('provides loading, error and empty-result states', () => {
    expect(getLanguageLoadingState().title).toContain('Loading');
    expect(getLanguageErrorState('offline').message).toBe('offline');
    expect(getLanguageEmptyState().message).toContain('official government directory');
  });

  it('keeps the public-service type list aligned with the directory', () => {
    expect(ACCESS_TYPES.length).toBe(5);
    expect(LANGUAGE_ACCESS_SERVICES.every((service) => service.timeSensitive)).toBe(true);
  });
});
