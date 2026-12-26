import { describe, expect, it } from 'vitest';
import { addCommitment, addObservation, addSource, advanceCommitment, createWorkspace, exportSummary, JURISDICTION_REFERENCES, officialUrl, safeText, sourceAge, STAGES, validateSource } from './model.js';
import { clearWorkspace, readWorkspace, restoreWorkspace, saveWorkspace } from './storage.js';

const today = '2026-12-26';
const source = { title: 'Synthetic access notice', authority: 'Example office', level: 'Municipal or local authority', type: 'Remediation update',
  url: 'https://example.gov.in/notice', status: 'Available when checked', publication: '2026-12-01', effective: '', checked: today };
const start = () => createWorkspace('Karnataka', 'Example district', 'Example public library').data;
const commit = { action: 'Review entrance route', owner: 'Facilities office', reported: 'Published commitment', sourceId: 'source-1', target: '', dependsOn: '' };

describe('building barrier tracker', () => {
  it('validates jurisdiction, private input and official source URLs', () => {
    expect(createWorkspace('Unknown', 'District', 'Building').error).toBeTruthy();
    expect(createWorkspace('Karnataka', 'District', '9876543210').error).toBeTruthy();
    expect(safeText('password: secret')).toBe(false);
    expect(officialUrl('https://example.gov.in/notice')).toBe(true);
    for (const url of ['http://example.gov.in', 'https://example.gov.in.evil.test', 'https://user@example.gov.in', 'https://example.gov.in/?id=1']) expect(officialUrl(url)).toBe(false);
    expect(validateSource({ ...source, checked: '2027-01-01' }, today)).toBeTruthy();
    expect(validateSource({ ...source, publication: '2026-02-30' }, today)).toBeTruthy();
    expect(sourceAge({ ...source, checked: '2026-01-01' }, today)).toMatch(/Stale/);
    expect(sourceAge({ ...source, status: 'Unavailable when checked' }, today)).toMatch(/Unavailable/);
    expect(sourceAge({ ...source, status: 'Conflicting information' }, today)).toMatch(/Conflicting/);
    expect(sourceAge(null, today)).toMatch(/Unavailable/);
    expect(JURISDICTION_REFERENCES.Maharashtra.every((ref) => officialUrl(ref.url) && ref.jurisdiction === 'Maharashtra')).toBe(true);
    expect(exportSummary(start())).not.toContain('Aaple Sarkar');
  });
  it('keeps observations separate and requires a source for public references and commitments', () => {
    let data = start();
    expect(addSource(data, source, today).error).toBeUndefined();
    data = addSource(data, source, today).data;
    expect(addSource(data, source, today).error).toBeTruthy();
    const observation = { type: 'Public record reference', barrier: 'Entrance or route', date: today, note: 'Entrance route needs review', sourceId: '' };
    expect(addObservation(data, observation, today).error).toBeTruthy();
    expect(addObservation(data, { ...observation, sourceId: 'source-1' }, today).data.observations[0].type).toBe('Public record reference');
    expect(addObservation(data, { ...observation, type: 'Resident observation', note: '9876543210' }, today).error).toBeTruthy();
    expect(addCommitment(data, { ...commit, sourceId: '' }).error).toBeTruthy();
  });
  it('enforces dependencies and ordered user-reported status history', () => {
    let data = addSource(start(), source, today).data;
    data = addCommitment(data, commit).data;
    data = addCommitment(data, { ...commit, action: 'Review signage', dependsOn: 'commitment-1' }).data;
    expect(advanceCommitment(data, 'commitment-2', today, 'Enquiry sent').error).toMatch(/dependency/);
    for (let i = 1; i < STAGES.length; i += 1) data = advanceCommitment(data, 'commitment-1', today, 'Office update').data;
    expect(data.commitments[0].stage).toBe(STAGES.length - 1);
    expect(advanceCommitment(data, 'commitment-1', today, 'Again').error).toBeTruthy();
    data = advanceCommitment(data, 'commitment-2', today, 'Enquiry sent').data;
    expect(advanceCommitment(data, 'commitment-2', '2026-01-01', 'Response').error).toMatch(/precede/);
    expect(advanceCommitment(data, 'commitment-2', today, 'Invalid status', 0).error).toMatch(/later/);
    data = advanceCommitment(data, 'commitment-2', today, 'Work observed', 3).data;
    expect(restoreWorkspace(JSON.stringify(data), today).commitments[1].stage).toBe(3);
    expect(exportSummary(data)).toContain('No official audit');
  });
  it('restores validated local drafts and handles corrupt or unavailable storage', () => {
    const values = new Map();
    const storage = { getItem: (k) => values.get(k) || null, setItem: (k, v) => values.set(k, v), removeItem: (k) => values.delete(k) };
    let data = addSource(start(), source, today).data;
    data = addCommitment(data, commit).data;
    data = advanceCommitment(data, 'commitment-1', today, 'Enquiry sent').data;
    expect(saveWorkspace(storage, { ...data, draft: 'Please confirm the office.' })).toBe('');
    expect(readWorkspace(storage, today).data).toMatchObject({ state: 'Karnataka', draft: 'Please confirm the office.', commitments: [{ stage: 1 }] });
    expect(restoreWorkspace('{invalid', today)).toBeNull();
    expect(restoreWorkspace(JSON.stringify({ ...data, state: 'Unknown' }), today)).toBeNull();
    expect(readWorkspace(null, today).error).toMatch(/unavailable/);
    expect(clearWorkspace(storage)).toBe('');
    expect(readWorkspace(storage, today).data).toBeNull();
  });
});
