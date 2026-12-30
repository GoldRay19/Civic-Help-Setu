import { describe, expect, it } from 'vitest';
import { buildDraft, buildExport, canTransition, classifyRecord, containsWorkerPersonalData, createEntry, findDuplicate, isHttpsSource, isValidDate, suggestSupportRoute, validateEntry } from './domainRules';
import { sanitationSupportFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'sanitation-worker',
  maxAgeDays: 30,
  draftTitle: 'Sanitation worker support preparation',
  duplicateKeys: ['serviceArea', 'issueCategory', 'observedDate', 'affectedService'],
  exportFields: ['localReference','serviceArea','issueCategory','affectedService','reportingRoute','sourceUrl','verifiedAt','status'],
  fields: [
    { name: 'serviceArea', required: true, maxLength: 100 },
    { name: 'issueCategory', required: true, type: 'select', options: ['Protective support unavailable','Unsafe emergency assignment','Wage or relief delay','Service grievance'] },
    { name: 'affectedService', required: true, maxLength: 120 },
    { name: 'observedDate', required: true, type: 'date' },
    { name: 'reportingRoute', required: true, maxLength: 120 },
    { name: 'publicSummary', required: true, maxLength: 300 },
    { name: 'sourceUrl', required: true, type: 'url' },
    { name: 'verifiedAt', required: true, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft','prepared','authority-review','support-referral','follow-up','closed','unverified'] },
  ],
  initialStatus: 'draft',
  transitions: { draft:['prepared','unverified'], prepared:['authority-review','support-referral'], 'authority-review':['follow-up','support-referral','closed'], 'support-referral':['follow-up','closed'], 'follow-up':['closed'], unverified:['prepared'], closed:[] },
};
const valid = { serviceArea:'Example district', issueCategory:'Protective support unavailable', affectedService:'Municipal sanitation response', observedDate:'2026-12-29', reportingRoute:'Municipal occupational safety authority', publicSummary:'Protective support availability concern recorded without identifying any worker.', sourceUrl:'https://example.gov.in/sanitation/support', verifiedAt:'2026-12-29', status:'draft' };

describe('sanitation worker privacy and validation', () => {
  it('detects worker names, phone numbers, employee identifiers and credentials', () => {
    expect(containsWorkerPersonalData('worker name: Asha')).toBe(true);
    expect(containsWorkerPersonalData('mobile number 9876543210')).toBe(true);
    expect(containsWorkerPersonalData('employee id 123456')).toBe(true);
  });
  it('rejects identifying content from the public summary', () => {
    expect(validateEntry({ ...valid, publicSummary:'Worker name and mobile number are listed' }, workflow).publicSummary).toBeTruthy();
  });
  it('rejects hazardous instructions instead of presenting them as guidance', () => {
    expect(validateEntry({ ...valid, proposedAction:'Enter the sewer to inspect it' }, workflow).proposedAction).toBeTruthy();
  });
  it('validates dates and HTTPS sources strictly', () => {
    expect(isValidDate('2026-02-31')).toBe(false);
    expect(isHttpsSource('https://user:pass@example.gov.in')).toBe(false);
  });
  it('requires an area, issue category, service and safe observation summary', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['serviceArea','issueCategory','affectedService','observedDate','publicSummary']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a non-identifying and source-backed preparation record', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('sanitation support routing and lifecycle', () => {
  it('suggests authority categories without inventing contact details', () => {
    expect(suggestSupportRoute('Wage or relief delay')).toContain('Labour department');
    expect(suggestSupportRoute('Protective support unavailable')).toContain('Occupational safety authority');
  });
  it('detects duplicate reports by area, category, date and service', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('classifies stale and unverified sources conservatively', () => {
    expect(classifyRecord({ ...valid, verifiedAt:'' }, workflow, '2026-12-30').state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt:'2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('prevents invalid status jumps', () => {
    expect(canTransition({ ...valid, status:'draft' }, 'closed', workflow).allowed).toBe(false);
  });
  it('requires a source and route before a public listing transition', () => {
    expect(canTransition({ ...valid, sourceUrl:'', status:'authority-review' }, 'published', workflow).allowed).toBe(false);
  });
  it('creates a local reference rather than an authority complaint number', () => {
    const record = createEntry(valid, 2, workflow);
    expect(record.localReference).toBe('LOCAL-SAN-0002');
    expect(record.localOnly).toBe(true);
  });
  it('summarises the local register without claiming official resolution', () => {
    expect(classifyRecord({ ...valid, status:'closed' }, workflow).label).toContain('not an official case outcome');
  });
  it('exports spreadsheet-safe CSV', () => {
    expect(buildExport([{ ...valid, serviceArea:'=1+1' }], workflow)).toContain('"\'=1+1"');
  });
  it('builds a privacy warning into the preparation note', () => {
    expect(buildDraft({ ...valid, localReference:'LOCAL-SAN-1' }, workflow)).toContain('Do not include worker names');
  });
  it('uses only synthetic records in the starter register', () => {
    expect(sanitationSupportFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
