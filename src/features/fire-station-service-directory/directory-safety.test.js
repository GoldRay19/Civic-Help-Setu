import { describe, expect, it } from 'vitest';
import { validatePublicStationContact, routeFireServiceConcern, getFireServiceRoute } from './authority-routing.js';
import { createDirectoryRecord, directoryRecordWarnings, buildDirectoryCorrectionRequest } from './service-directory-planning.js';
import { compareStationEntries, validateStationEntry } from './coverage-and-services.js';

describe('directory privacy and correction safeguards', () => {
  it('does not accept a private employee mobile as a public contact', () => {
    const errors = validatePublicStationContact({
      authority: 'District fire authority',
      sourceUrl: 'https://fire.example.gov.in',
      publishedOn: '2026-12-30',
      personalMobile: true,
    });
    expect(errors.some((item) => item.includes('personal mobile'))).toBe(true);
  });

  it('does not publish an unverified public contact', () => {
    const errors = validatePublicStationContact({
      authority: 'District fire authority',
      sourceUrl: 'https://fire.example.gov.in',
      publishedOn: '2026-12-30',
      unverified: true,
    });
    expect(errors.some((item) => item.includes('Confirm the contact'))).toBe(true);
  });

  it('keeps estimated response time and operational staffing out of records', () => {
    const record = createDirectoryRecord({
      stationName: 'Central station',
      authority: 'District fire authority',
      publicAddress: 'Main Road',
    });
    expect(record.responseTime).toBeNull();
    expect(record.staffing).toBeNull();
    expect(directoryRecordWarnings(record)).toContain('Authority confirmation has not been recorded.');
  });

  it('requires source and jurisdiction before a station entry is accepted', () => {
    const errors = validateStationEntry({
      stationName: 'Central station',
      authority: 'District fire authority',
      publicAddress: 'Main Road',
      sourceUrl: 'https://fire.example.gov.in',
    });
    expect(errors).toContain('Record the source publication or last-checked date.');
  });

  it('flags possible duplicate entries for human review', () => {
    const result = compareStationEntries(
      { stationName: 'West Fire Station', publicAddress: 'West Road', authority: 'District A' },
      { stationName: 'West Fire Station', publicAddress: 'West Road', authority: 'District A' },
    );
    expect(result.possibleDuplicate).toBe(true);
    expect(result.instruction).toContain('confirmation');
  });

  it('routes immediate danger to emergency instructions rather than directory support', () => {
    const route = routeFireServiceConcern({ category: 'correction', immediateDanger: true });
    expect(route.id).toBe('emergency');
    expect(route.urgency).toBe('immediate');
  });

  it('keeps routine directory correction in a public information channel', () => {
    const route = routeFireServiceConcern({ category: 'correction' });
    expect(route.urgency).toBe('routine');
    expect(route.channel).toContain('directory');
  });

  it('creates a correction request that avoids operationally sensitive details', () => {
    const request = buildDirectoryCorrectionRequest(
      { stationName: 'Central station', authority: 'District fire authority' },
      'The public address appears to have changed.',
    );
    expect(request).toContain('public information only');
    expect(request).toContain('not requesting staff rosters');
  });
});
