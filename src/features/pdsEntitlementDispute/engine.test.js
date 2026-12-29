import { describe, expect, it } from 'vitest';
import { SOURCES, STATES } from './catalog.js';
import { buildSummary, prepareGuide, validateChoices } from './engine.js';

const day = '2026-07-18';
const portability = { issue: 'portability', home: 'Bihar', visited: 'Karnataka', district: 'Hassan' };

describe('PDS entitlement dispute routing', () => {
  it('validates required choices and rejects mismatched districts', () => {
    expect(Object.keys(validateChoices({}))).toEqual(['issue', 'home']);
    expect(validateChoices({ ...portability, visited: '' }).visited).toBeTruthy();
    expect(validateChoices({ ...portability, visited: 'Delhi' }).district).toBeTruthy();
    expect(validateChoices({ issue: 'grievance', home: 'Delhi' }).scope).toBeTruthy();
    expect(STATES).toHaveLength(36);
  });

  it('routes corrections to the issuing state and portability to the transaction state', () => {
    const correction = prepareGuide({ issue: 'correction', home: 'Maharashtra' }, day);
    expect(correction.state).toBe('Maharashtra');
    expect(correction.sources[0].state).toBe('Maharashtra');
    const guide = prepareGuide(portability, day);
    expect(guide.state).toBe('Karnataka');
    expect(guide.sources[0].district).toBe('Hassan');
    expect(guide.districtAvailable).toBe(true);
    expect(guide.sources.every(source => ['India', 'Karnataka', 'Bihar'].includes(source.state))).toBe(true);
    const grievance = prepareGuide({ issue: 'grievance', home: 'Delhi', scope: 'visited', visited: 'Tamil Nadu' }, day);
    expect(grievance.state).toBe('Tamil Nadu');
    expect(grievance.sources.some(source => source.state === 'Delhi' && source.issuingReference)).toBe(true);
  });

  it('does not invent local sources or promote stale and conflicting records', () => {
    const other = prepareGuide({ issue: 'household', home: 'Kerala' }, day);
    expect(other.stateAvailable).toBe(false);
    expect(other.districtAvailable).toBe(false);
    const stale = prepareGuide(portability, '2027-01-16');
    expect(stale.sources.every(source => !source.canPresentAsCurrentVerified)).toBe(true);
    const conflicting = prepareGuide(portability, day, [
      { ...SOURCES.find(source => source.id === 'PDS-KA-DIRECTORY'), verificationStatus: 'conflicting' },
    ]);
    expect(conflicting.sources[0].effectiveStatus).toBe('conflicting');
    expect(conflicting.stateAvailable).toBe(false);
    expect(prepareGuide(portability, day, []).status).toBe('empty');
    expect(prepareGuide(portability, day, null).status).toBe('error');
    expect(prepareGuide(portability, '2026-02-30').status).toBe('error');
  });

  it('exports only fixed choices and verified citations', () => {
    const text = buildSummary({ ...portability, privateNote: 'secret' }, { 0: true }, day);
    expect(text).toContain('[x]');
    expect(text).toContain('https://hassan.nic.in/');
    expect(text).toContain('No grievance has been submitted');
    expect(text).not.toContain('secret');
    expect(text.split('\n').length).toBeGreaterThan(5);
    expect(buildSummary(portability, {}, '2027-01-16')).not.toContain('https://');
  });
});
