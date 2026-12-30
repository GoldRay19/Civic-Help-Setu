import { describe, expect, it } from 'vitest';
import { CONCERNS, REGIONS, ROUTES, SOURCES, STAGES } from './catalog.js';
import { buildChecklist, resolveGuide, sourceState, validateChoices } from './engine.js';

const day = '2026-07-18';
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
      Object.values(routes).forEach(id => expect(SOURCES[id].geography).toBe(region));
    });
    expect(resolveGuide(selection, day).sources[0].id).toBe('mpcb');
    expect(resolveGuide({ ...selection, region: 'Tamil Nadu' }, day).sources[0].id).toBe('tnpcb');
    expect(resolveGuide({ ...selection, region: 'Delhi', concern: CONCERNS[1] }, day).sources[0].id).toBe('delhi');
    expect(resolveGuide({ ...selection, region: 'Uttar Pradesh', concern: CONCERNS[3] }, day).sources[0].id).toBe('upDistrict');
    expect(resolveGuide({ ...selection, concern: CONCERNS[2], localArea: 'Mumbai municipal area' }, day).sources[0].id).toBe('mumbai');
    expect(resolveGuide({ ...selection, concern: CONCERNS[2], localArea: 'Other or unknown' }, day).sources[0].id).toBe('maDistrict');
    expect(resolveGuide({ ...selection, region: 'Tamil Nadu', concern: CONCERNS[2], localArea: 'Mumbai municipal area' }, day).state).toBe('unavailable');
    expect(resolveGuide({ ...selection, region: 'Other or unknown' }, day).state).toBe('unavailable');
  });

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
    expect(sourceState({ ...source, published: '2027-01-01' }, day)).toBe('unverified');
    expect(sourceState(null, day)).toBe('unavailable');
    expect(resolveGuide(selection, day, SOURCES, ['mpcb']).state).toBe('conflicting');
    expect(resolveGuide(selection, day, { ...SOURCES, mpcb: { ...source, geography: 'Delhi' } }).state).toBe('unavailable');
  });

  it('exports selections and citations without arbitrary input or claims of filing', () => {
    const text = buildChecklist({ ...selection, notes: 'private identifier' }, { 0: true }, day);
    expect(text).toContain('[x]');
    expect(text).toContain(SOURCES.mpcb.url);
    expect(text).toContain('No report has been submitted');
    expect(text).not.toContain('private identifier');
  });
});
