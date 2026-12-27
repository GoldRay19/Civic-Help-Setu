import { describe, expect, it } from 'vitest';
import {
  areas,
  citation,
  daysBetween,
  directory,
  isDay,
  resolveJurisdictionConfig,
  sourcesFor,
  validateCustomSource,
  validateJurisdictionConfig,
} from './directory.js';

describe('socialPensionDelay directory & source validation', () => {
  const TODAY = '2026-12-26';

  it('validates calendar dates and computes day deltas accurately', () => {
    expect(isDay('2026-12-26')).toBe(true);
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('26-12-2026')).toBe(false);
    expect(daysBetween('2026-12-01', '2026-12-26')).toBe(25);
  });

  it('returns verified official metadata for Delhi and Kerala jurisdictions and empty list for other', () => {
    const delhiSources = sourcesFor('delhi', TODAY);
    expect(delhiSources).toHaveLength(4);
    expect(delhiSources.every((s) => s.status === 'verified' && s.provenance === 'official_directory')).toBe(true);
    expect(delhiSources.find((s) => s.id === 'circular')?.published).toBe('2024-11-29');

    const ruralSources = sourcesFor('rural', TODAY);
    expect(ruralSources.find((s) => s.id === 'local')?.guidance).toContain('Grama Panchayat Secretary');

    const urbanSources = sourcesFor('urban', TODAY);
    expect(urbanSources.find((s) => s.id === 'local')?.guidance).toContain('Municipality or Corporation Secretary');

    expect(sourcesFor('other', TODAY)).toEqual([]);
    expect(sourcesFor('unknown-area', TODAY)).toEqual([]);
  });

  it('flags stale sources (> 90 days or custom threshold) and hides stale procedural guidance', () => {
    const staleDay = '2027-04-15';
    const sources = sourcesFor('delhi', staleDay);
    expect(sources.every((s) => s.status === 'stale')).toBe(true);
    expect(sources.every((s) => s.warning.includes('Stale source'))).toBe(true);
    expect(sources.every((s) => s.guidance === '')).toBe(true);

    const customThreshold = sourcesFor('delhi', '2027-01-20', [], directory, { staleAfterDays: 14 });
    expect(customThreshold.every((s) => s.status === 'stale')).toBe(true);
  });

  it('detects unavailable, flagged, tampered, or future-dated sources without exposing bad links', () => {
    const flagged = sourcesFor('delhi', TODAY, ['assistance']);
    const flaggedRow = flagged.find((s) => s.id === 'assistance');
    expect(flaggedRow.status).toBe('unavailable');
    expect(flaggedRow.warning).toContain('Marked unavailable or disputed by you.');
    expect(flaggedRow.guidance).toBe('');

    const tampered = sourcesFor('delhi', TODAY, [], {
      ...directory,
      assistance: { ...directory.assistance, url: 'https://unofficial.example.com/scheme' },
      districts: { ...directory.districts, checked: '2026-12-27' },
      circular: { ...directory.circular, available: false },
      grievance: { ...directory.grievance, published: '2027-01-01' },
    });
    for (const row of tampered) {
      expect(row.status).toBe('unavailable');
      expect(row.warning).toContain('Source unavailable or inconsistent');
      expect(row.url).toBeUndefined();
    }
  });

  it('formats complete citations with dates, jurisdiction, provenance, and warnings', () => {
    const [row] = sourcesFor('delhi', '2027-04-15');
    const text = citation(row);
    expect(text).toContain(directory.assistance.title);
    expect(text).toContain(directory.assistance.authority);
    expect(text).toContain('Last verified 2026-12-26');
    expect(text).toContain('Stale source');
  });

  it('validates configurable jurisdiction rules and custom sources safely', () => {
    const customSource = validateCustomSource(
      {
        title: 'State Pension Operational Circular',
        authority: 'Department of Social Justice',
        scope: 'Maharashtra',
        url: 'https://sjsa.maharashtra.gov.in/en/schemes',
        published: '2026-01-10',
        effective: '2026-02-01',
        checked: '2026-12-20',
        guidance: 'Confirm verification office on receipt.',
      },
      TODAY
    );
    expect(customSource.status).toBe('verified');
    expect(customSource.provenance).toBe('user_configured');
    expect(customSource.isOfficialDomain).toBe(true);

    const nonGov = validateCustomSource(
      {
        title: 'Civic Portal Reference',
        authority: 'State Agency',
        scope: 'State',
        url: 'https://example.org/pension-info',
        checked: '2026-12-20',
      },
      TODAY
    );
    expect(nonGov.isOfficialDomain).toBe(false);
    expect(nonGov.warning).toContain('outside .gov.in / .nic.in');

    const resolved = resolveJurisdictionConfig(
      'other',
      {
        label: 'State Welfare Pension · District Track',
        staleAfterDays: 60,
        stageAuthorities: {
          verification: { office: 'Verification office', roleNote: 'Block office enquiry' },
        },
        documentCategories: ['Application receipt', 'Age evidence'],
        customSources: [customSource],
      },
      TODAY
    );
    expect(resolved.isCustom).toBe(true);
    expect(resolved.provenance).toBe('user_configured');
    expect(resolved.staleAfterDays).toBe(60);
    expect(resolved.stageAuthorities.verification.office).toBe('Verification office');
    expect(resolved.documentCategories).toEqual(['Application receipt', 'Age evidence']);

    const mergedSources = sourcesFor('other', TODAY, [], directory, {
      staleAfterDays: resolved.staleAfterDays,
      customSources: resolved.customSources,
    });
    expect(mergedSources).toHaveLength(1);
    expect(mergedSources[0].provenance).toBe('user_configured');
  });

  it('rejects unsafe URLs, invalid dates, out-of-range thresholds, HTML, and PII in custom rules', () => {
    expect(() =>
      validateCustomSource(
        {
          title: 'Bad link',
          authority: 'Office',
          scope: 'State',
          url: 'javascript:alert(1)',
          checked: TODAY,
        },
        TODAY
      )
    ).toThrow(/valid http\(s\) URL/i);

    expect(() =>
      validateCustomSource(
        {
          title: 'Future check',
          authority: 'Office',
          scope: 'State',
          url: 'https://example.gov.in/',
          checked: '2026-12-27',
        },
        TODAY
      )
    ).toThrow(/up to today/i);

    expect(() =>
      validateCustomSource(
        {
          title: 'Bad pub date',
          authority: 'Office',
          scope: 'State',
          url: 'https://example.gov.in/',
          published: '2026-12-25',
          checked: '2026-12-20',
        },
        TODAY
      )
    ).toThrow(/on or before/i);

    expect(() =>
      validateJurisdictionConfig({ label: 'Test', staleAfterDays: 2 }, TODAY)
    ).toThrow(/between 7 and 365/i);

    expect(() =>
      validateJurisdictionConfig({ label: 'Aadhaar 1234 5678 9012 rule' }, TODAY)
    ).toThrow(/personal numbers/i);

    expect(() =>
      validateJurisdictionConfig({ label: '<script>alert(1)</script>' }, TODAY)
    ).toThrow(/HTML tags/i);

    expect(areas.other.escalationRoute.exists).toBe(false);
    expect(areas.delhi.escalationRoute.exists).toBe(true);
  });
});
