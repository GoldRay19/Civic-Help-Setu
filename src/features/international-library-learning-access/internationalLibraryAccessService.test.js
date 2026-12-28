import { describe, expect, it } from 'vitest';
import {
  buildDiscoveryChecklist,
  DESTINATIONS,
  filterLibraryServices,
  getDirectoryEmptyState,
  getDirectoryErrorState,
  getDirectoryLoadingState,
  getDestination,
  getOfficialStatusLabel,
  getPrivacyNotice,
  getScopeNotice,
  getService,
  getServiceChecklist,
  getSourceFreshness,
  LIBRARY_SERVICES,
  OFFICIAL_DISCOVERY,
  SERVICE_TYPES,
  validateDirectoryFilters,
  createSavedServiceNote,
} from './internationalLibraryAccessService';

describe('destination and service discovery', () => {
  it('contains the selected Toronto and New York destination jurisdictions', () => {
    expect(DESTINATIONS.map((item) => item.id)).toEqual(['toronto-ca', 'new-york-us']);
    expect(getDestination('toronto-ca').country).toBe('Canada');
    expect(getDestination('new-york-us').country).toBe('United States');
    expect(getDestination('unknown')).toBeNull();
  });

  it('filters services by destination and service type', () => {
    expect(filterLibraryServices({ destinationId: 'toronto-ca' }).every((item) => item.destinationId === 'toronto-ca')).toBe(true);
    expect(filterLibraryServices({ serviceType: 'language-learning' }).every((item) => item.type.includes('language-learning'))).toBe(true);
    expect(filterLibraryServices({ destinationId: 'new-york-us', serviceType: 'language-learning' }).length).toBeGreaterThan(0);
  });

  it('supports case-insensitive search across provider, service and jurisdiction', () => {
    expect(filterLibraryServices({ query: 'brooklyn' }).map((item) => item.id)).toContain('bpl-immigrant');
    expect(filterLibraryServices({ query: 'ENGLISH' }).length).toBeGreaterThan(0);
  });

  it('returns an empty array when no service matches without claiming the service is unavailable', () => {
    const result = filterLibraryServices({ query: 'nonexistent city programme' });
    expect(result).toEqual([]);
    expect(getDirectoryEmptyState({ destinationId: 'all' }).message).toContain('does not mean');
  });

  it('validates known destinations and service types', () => {
    expect(validateDirectoryFilters({ destinationId: 'toronto-ca', serviceType: 'language-learning' }).ok).toBe(true);
    expect(validateDirectoryFilters({ destinationId: 'mars', serviceType: 'all' }).ok).toBe(false);
    expect(validateDirectoryFilters({ destinationId: 'all', serviceType: 'unknown' }).ok).toBe(false);
  });
});

describe('provider records and source lineage', () => {
  it('keeps official requirements separate from general guidance', () => {
    for (const service of LIBRARY_SERVICES) {
      expect(service.officialRequirements.length).toBeGreaterThan(0);
      expect(service.generalGuidance.length).toBeGreaterThan(0);
      expect(service.sourceUrl.startsWith('https://')).toBe(true);
      expect(service.jurisdiction).toBeTruthy();
      expect(service.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('includes distinct public library systems for each New York borough service area', () => {
    expect(getService('nypl-immigrant').jurisdiction).toContain('Bronx');
    expect(getService('bpl-immigrant').jurisdiction).toContain('Brooklyn');
    expect(getService('qpl-adult-learning').jurisdiction).toContain('Queens');
    expect(getService('nypl-immigrant').notes).toContain('Brooklyn and Queens');
  });

  it('labels government, government-directory and service-provider sources distinctly', () => {
    expect(getOfficialStatusLabel(getService('nyc-we-speak'))).toContain('government');
    expect(getOfficialStatusLabel(getService('qpl-adult-learning'))).toContain('Government service');
    expect(getOfficialStatusLabel(getService('tpl-newcomer'))).toContain('service-provider');
  });

  it('flags schedules and programme details as time-sensitive', () => {
    expect(LIBRARY_SERVICES.every((service) => service.timeSensitive)).toBe(true);
    expect(LIBRARY_SERVICES.every((service) => service.timeSensitiveReason.length > 10)).toBe(true);
  });

  it('returns service-specific preparation checklist and null for unknown service', () => {
    expect(getServiceChecklist('tpl-newcomer').length).toBeGreaterThan(2);
    expect(getServiceChecklist('unknown')).toEqual([]);
  });

  it('shows review-soon or outdated states when a source date ages', () => {
    expect(getSourceFreshness(getService('tpl-newcomer'), '2026-12-28').state).toBe('recent');
    expect(getSourceFreshness(getService('tpl-newcomer'), '2027-04-01').state).toBe('review-soon');
    expect(getSourceFreshness(getService('tpl-newcomer'), '2028-01-01').state).toBe('outdated');
    expect(getSourceFreshness({}).state).toBe('unverified');
  });
});

describe('checklists, safe notes and directory states', () => {
  it('builds a practical destination discovery checklist', () => {
    const list = buildDiscoveryChecklist(getDestination('toronto-ca'));
    expect(list.length).toBeGreaterThanOrEqual(5);
    expect(list.join(' ')).toContain('Toronto');
    expect(list.join(' ')).toContain('proof of address');
  });

  it('creates a local non-identifying note and rejects identity details', () => {
    const result = createSavedServiceNote('tpl-newcomer', 'Ask about next English session.', () => 'note-1');
    expect(result.ok).toBe(true);
    expect(result.record.id).toBe('note-1');
    expect(result.record.privacy).toBe('non-identifying-local-note');
    expect(createSavedServiceNote('tpl-newcomer', 'Passport number 123456789012').ok).toBe(false);
    expect(createSavedServiceNote('tpl-newcomer', 'email person@example.com').ok).toBe(false);
  });

  it('handles empty, loading and error states with useful next steps', () => {
    expect(getDirectoryLoadingState().title).toContain('Loading');
    expect(getDirectoryErrorState('Network error').message).toBe('Network error');
    expect(getDirectoryEmptyState({ destinationId: 'not-listed' }).title).toContain('not in this directory');
  });

  it('provides privacy and coverage limitations', () => {
    expect(getPrivacyNotice()).toContain('passport number');
    expect(getScopeNotice()).toContain('selected services');
  });

  it('includes official discovery sources for additional local research', () => {
    expect(OFFICIAL_DISCOVERY.length).toBeGreaterThanOrEqual(3);
    expect(OFFICIAL_DISCOVERY.every((item) => item.url.startsWith('https://'))).toBe(true);
    expect(SERVICE_TYPES.length).toBeGreaterThan(4);
  });
});
