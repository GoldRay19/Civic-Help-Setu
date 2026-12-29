import { describe, expect, it } from 'vitest';
import { sources } from './sourceCatalog.js';
import { checklistExport, chooseJurisdiction, createWorkspace, enquiryText, filterSources, guidanceState,
  moveStep, safeNote, safeOfficialUrl, sourceHealth, updateFollowup, validDate } from './workspace.js';

describe('market sanitation workspace', () => {
  it('requires a jurisdiction and resets private state when changing jurisdiction', () => {
    const initial = createWorkspace();
    expect(moveStep(initial, 2)).toBe(initial);
    const chosen = chooseJurisdiction(initial, 'guwahati');
    expect(moveStep(chosen, 2).step).toBe(2);
    expect(chooseJurisdiction({ ...chosen, note: 'Drainage question' }, 'chandigarh').note).toBe('');
    expect(chooseJurisdiction(chosen, 'unknown')).toBe(chosen);
  });
  it('validates transitions and response dates without deciding outcomes', () => {
    const state = createWorkspace();
    expect(updateFollowup(state, 'response_recorded', '2026-12-01')).toBe(state);
    const sent = updateFollowup(state, 'sent_externally');
    expect(updateFollowup(sent, 'response_recorded', '2026-02-30')).toBe(sent);
    expect(updateFollowup(sent, 'response_recorded', '2027-01-01', '2026-12-29')).toBe(sent);
    const response = updateFollowup(sent, 'response_recorded', '2026-12-01', '2026-12-29');
    expect(response.followup).toBe('response_recorded');
    expect(updateFollowup(response, 'followup_needed').followup).toBe('followup_needed');
  });
  it('checks source hosts, jurisdiction, dates, staleness and conflicts', () => {
    const source = sources[0];
    expect(safeOfficialUrl('https://gmc.assam.gov.in.evil.example/x')).toBe(false);
    expect(safeOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(safeOfficialUrl('https://user@gmc.assam.gov.in/x')).toBe(false);
    expect(sourceHealth(source, sources, '2026-12-29')).toBe('reviewed');
    expect(sourceHealth({ ...source, url: sources[2].url }, sources)).toBe('missing');
    expect(sourceHealth(source, sources, '2028-01-01')).toBe('stale');
    expect(sourceHealth({ ...source, status: 'unavailable' }, sources)).toBe('unavailable');
    expect(sourceHealth({ ...source, verifiedOn: null }, sources)).toBe('missing');
    expect(sourceHealth(source, [...sources, { ...source, id: 'other', url: source.url + '/other' }])).toBe('conflicting');
    expect(validDate('2026-02-30')).toBe(false);
  });
  it('flags competing guidance versions and filters by jurisdiction', () => {
    expect(guidanceState('guwahati').status).toBe('reviewed');
    expect(guidanceState('guwahati', [
      { jurisdiction: 'guwahati', version: 1, guidance: 'A' },
      { jurisdiction: 'guwahati', version: 1, guidance: 'B' },
    ]).status).toBe('conflicting');
    expect(filterSources(sources, 'chandigarh').map((s) => s.id)).toEqual(['chd-market-visit', 'chd-market-action', 'fssai-checklists']);
    expect(filterSources(sources, 'guwahati', 'no match')).toHaveLength(0);
  });
  it('rejects credentials and identifiers and excludes private notes from exports and drafts', () => {
    for (const text of ['password: secret123', 'OTP 123456', '1234 5678 9012', 'ABCDE1234F', 'test@example.com', '123456789012']) {
      expect(safeNote(text)).toBe(false);
    }
    expect(safeNote('Check drainage near the entrance')).toBe(true);
    const state = { ...chooseJurisdiction(createWorkspace(), 'guwahati'), selected: ['gmc-health'],
      note: 'Private observation', observation: 'drainage' };
    expect(JSON.stringify(checklistExport(state, sources))).not.toContain('Private observation');
    expect(enquiryText(state, sources)).toContain(sources[0].url);
    expect(enquiryText(state, sources)).not.toContain('Private observation');
  });
});
