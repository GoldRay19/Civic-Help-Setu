import { describe, expect, it } from 'vitest';
import {
  AUTHORITY_LEVELS,
  CONCERNS,
  CORRECTION_ISSUE_TYPES,
  REGIONS,
  ROUTES,
  RULE_VERSION,
  SOURCES,
  STAGES,
} from './catalog.js';
import {
  buildChecklist,
  buildCorrectionReport,
  getChecklistItems,
  redactSensitiveText,
  resolveGuide,
  sourceFreshnessMeta,
  sourceState,
  validateChoices,
} from './engine.js';

const day = '2026-07-18';
const lateDay = '2026-12-30';
const selection = { urgency: 'No immediate danger', region: REGIONS[0], concern: CONCERNS[0], stage: STAGES[0] };

describe('industrial hazard source routing', () => {
  it('validates every choice and prioritises immediate danger', () => {
    expect(Object.keys(validateChoices({}))).toHaveLength(4);
    expect(resolveGuide({ urgency: 'Unsure' }, day).state).toBe('urgent');
    expect(resolveGuide({ ...selection, region: 'Unlisted' }, day).state).toBe('incomplete');
    expect(buildChecklist({ urgency: 'Immediate danger' }, {}, day)).toBe('');
  });

  it('keeps state and district references within their stated geography', () => {
    Object.entries(ROUTES).forEach(([region, routes]) => {
      Object.values(routes).forEach((id) => expect(SOURCES[id].geography).toBe(region));
    });
    expect(resolveGuide(selection, day).sources[0].id).toBe('mpcb');
    expect(resolveGuide({ ...selection, region: 'Tamil Nadu' }, day).sources[0].id).toBe('tnpcb');
    expect(resolveGuide({ ...selection, region: 'Delhi', concern: CONCERNS[1] }, day).sources[0].id).toBe('delhi');
    expect(resolveGuide({ ...selection, region: 'Delhi', concern: CONCERNS[0] }, lateDay).sources[0].id).toBe('dpcc');
    expect(resolveGuide({ ...selection, region: 'Uttar Pradesh', concern: CONCERNS[3] }, day).sources[0].id).toBe('upDistrict');
    expect(resolveGuide({ ...selection, region: 'Uttar Pradesh', concern: CONCERNS[0] }, lateDay).sources[0].id).toBe('uppcb');
    expect(resolveGuide({ ...selection, region: 'Gujarat', concern: CONCERNS[0] }, lateDay).sources[0].id).toBe('gpcb');
    expect(resolveGuide({ ...selection, concern: CONCERNS[2], localArea: 'Mumbai municipal area' }, day).sources[0].id).toBe('mumbai');
    expect(resolveGuide({ ...selection, concern: CONCERNS[2], localArea: 'Other or unknown' }, day).sources[0].id).toBe('maDistrict');
    expect(resolveGuide({ ...selection, region: 'Tamil Nadu', concern: CONCERNS[2], localArea: 'Mumbai municipal area' }, day).state).toBe('unavailable');
    expect(resolveGuide({ ...selection, region: 'Other or unknown' }, day).state).toBe('unavailable');
  });


  it('returns central, state, district, and local governance tiers with rule version', () => {
    const guide = resolveGuide(
      { ...selection, concern: CONCERNS[2], localArea: 'Mumbai municipal area', stage: STAGES[2] },
      lateDay,
    );
    expect(guide.ruleVersion).toBe(RULE_VERSION);
    expect(guide.tiers.map((tier) => tier.level)).toEqual(AUTHORITY_LEVELS);
    expect(guide.tiers.find((tier) => tier.level === 'Local').source.id).toBe('mumbai');
    expect(guide.tiers.find((tier) => tier.level === 'District').source.id).toBe('maDistrict');
    expect(guide.tiers.find((tier) => tier.level === 'State').source.id).toBe('mpcb');
    expect(guide.tiers.find((tier) => tier.level === 'Central').source.id).toBe('cpcb');
    expect(guide.stageGuide.statusLabel).toContain('Follow-up');
    expect(guide.escalationPaths.length).toBeGreaterThanOrEqual(4);
    expect(guide.documents.concernSpecific.length).toBeGreaterThan(0);
    expect(guide.documents.privacy.length).toBeGreaterThan(0);
  });

  it('flags invalid, stale, near-stale, future, conflicting and unavailable sources', () => {

  it('handles new region mappings for Madhya Pradesh, Karnataka, and Central/India', () => {
    // Madhya Pradesh and Karnataka only have district mappings; test with unclear concern (district kind)
    expect(resolveGuide({ ...selection, region: 'Madhya Pradesh', concern: CONCERNS[3] }, day).sources[0].id).toBe('mpcz');
    expect(resolveGuide({ ...selection, region: 'Karnataka', concern: CONCERNS[3] }, day).sources[0].id).toBe('kspcb');
    // Central/India has pollution mapping; test with air/water concern
    expect(resolveGuide({ ...selection, region: 'Central/India', concern: CONCERNS[0] }, day).sources[0].id).toBe('cpcb');
  });

  it('flags invalid, stale, future, conflicting and unavailable sources', () => {

    const source = SOURCES.mpcb;
    expect(sourceState(source, day)).toBe('verified');
    expect(sourceState(source, '2027-01-16')).toBe('stale');
    expect(sourceState(source, '2026-07-17')).toBe('unverified');
    expect(sourceState({ ...source, verified: '2026-02-30' }, day)).toBe('unverified');
    expect(sourceState({ ...source, url: 'https://mpcb.gov.in.evil.example/' }, day)).toBe('unverified');
    expect(sourceState({ ...source, url: 'http://mpcb.gov.in/en/faq' }, day)).toBe('unverified');
    expect(sourceState({ ...source, url: 'https://user:pass@mpcb.gov.in/en/faq' }, day)).toBe('unverified');
    expect(sourceState({ ...source, url: 'https://mpcb.gov.in:8443/en/faq' }, day)).toBe('unverified');
    expect(sourceState({ ...source, published: '2027-01-01' }, day)).toBe('unverified');
    expect(sourceState(null, day)).toBe('unavailable');
    expect(resolveGuide(selection, day, SOURCES, ['mpcb']).state).toBe('conflicting');
    expect(resolveGuide(selection, day, { ...SOURCES, mpcb: { ...source, conflicting: true } }).state).toBe('conflicting');
    expect(resolveGuide(selection, day, { ...SOURCES, mpcb: { ...source, geography: 'Delhi' } }).state).toBe('unavailable');

    const kspcbGuide = resolveGuide({ ...selection, region: 'Karnataka' }, lateDay);
    expect(kspcbGuide.state).toBe('stale');
    expect(kspcbGuide.sources[0].meta.linkAllowed).toBe(false);
    expect(kspcbGuide.sources[0].meta.displayUrl).toBe(SOURCES.kspcb.url);
    expect(kspcbGuide.dataNotices.some((notice) => notice.level === 'stale')).toBe(true);

    const nearStaleMeta = sourceFreshnessMeta(SOURCES.mpcb, lateDay);
    expect(nearStaleMeta.status).toBe('verified');
    expect(nearStaleMeta.isNearStale).toBe(true);
    expect(nearStaleMeta.daysRemaining).toBeGreaterThanOrEqual(0);
  });

  it('exports selections and citations without arbitrary input or claims of filing', () => {
    const text = buildChecklist({ ...selection, notes: 'private identifier' }, { 0: true, 'doc-0': true, 'priv-0': true }, day);
    expect(text).toContain('[x]');
    expect(text).toContain(SOURCES.mpcb.url);
    expect(text).toContain('Rule version: ' + RULE_VERSION);
    expect(text).toContain('No report has been submitted');
    expect(text).toContain('Privacy and redaction');
    expect(text).not.toContain('private identifier');

    const staleText = buildChecklist({ ...selection, region: 'Karnataka' }, {}, lateDay);
    expect(staleText).toContain('Flagged references');
    expect(staleText).toContain('Link withheld');

    expect(getChecklistItems(CONCERNS[0]).length).toBeGreaterThan(8);
  });

  it('redacts sensitive tokens and builds allowlisted correction reports', () => {
    expect(redactSensitiveText('Contact me at user@example.org or 9876543210, ID 1234 5678 9012, ABCDE1234F'))
      .toBe('Contact me at [REDACTED_EMAIL] or [REDACTED_PHONE], ID [REDACTED_ID], [REDACTED_PAN]');

    const report = buildCorrectionReport({
      sourceId: 'kspcb',
      issueType: CORRECTION_ISSUE_TYPES[0],
      region: 'Karnataka',
      today: lateDay,
      extraPrivate: 'must not leak',
    });
    expect(report).toContain('Source ID: kspcb');
    expect(report).toContain('Freshness status: stale');
    expect(report).toContain(SOURCES.kspcb.url);
    expect(report).toContain('Do NOT attach personal details');
    expect(report).not.toContain('must not leak');

    const badUrlReport = buildCorrectionReport({
      sourceId: 'mpcb',
      issueType: 'email test@example.org',
      region: 'Unlisted',
      sources: { ...SOURCES, mpcb: { ...SOURCES.mpcb, url: 'https://evil.example/' } },
      today: lateDay,
    });
    expect(badUrlReport).toContain('URL invalid or withheld');
    expect(badUrlReport).toContain('Jurisdiction: Not specified');
    expect(badUrlReport).toContain('[REDACTED_EMAIL]');
  });
});
