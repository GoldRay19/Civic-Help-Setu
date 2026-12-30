import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsPrivateWorksData,
  containsUnsafeRepairAdvice, createEntry, findDuplicate, secureSource, validDate, validateEntry,
} from './domainRules';
import { publicWorksFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'public-works',
  maxAgeDays: 30,
  draftTitle: 'Public works contractor issue preparation',
  duplicateKeys: ['district', 'area', 'publicAsset', 'observationDate'],
  exportFields: ['localReference', 'district', 'area', 'publicAsset', 'workOrderReference', 'authority', 'contractorStatus', 'issueObserved', 'observationDate', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'district', required: true, maxLength: 100 },
    { name: 'area', required: true, maxLength: 120 },
    { name: 'publicAsset', required: true, type: 'select', options: ['Public road', 'Public drain', 'Bridge', 'Streetlight', 'Public water asset'] },
    { name: 'workOrderReference', required: false, maxLength: 80 },
    { name: 'authority', required: false, maxLength: 120 },
    { name: 'contractorStatus', required: true, type: 'select', options: ['Work progress notice published', 'Community report of delay', 'Work suspended notice', 'Withdrawn notice', 'Unknown'] },
    { name: 'claimType', required: true, type: 'select', options: ['Resident observation', 'authority-confirmed contractor failure'] },
    { name: 'issueObserved', required: true, maxLength: 240 },
    { name: 'observationDate', required: true, type: 'date' },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'observation-recorded', 'authority-review', 'contractor-notified', 'repair-scheduled', 'repair-confirmed', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['observation-recorded', 'unverified'],
    'observation-recorded': ['authority-review', 'withdrawn'],
    'authority-review': ['contractor-notified', 'repair-scheduled', 'withdrawn'],
    'contractor-notified': ['repair-scheduled', 'withdrawn'],
    'repair-scheduled': ['repair-confirmed', 'withdrawn'],
    'repair-confirmed': [],
    unverified: ['authority-review'],
    withdrawn: [],
  },
};
const valid = {
  district: 'Example district',
  area: 'Ward A public road',
  publicAsset: 'Public road',
  workOrderReference: 'WO-01',
  authority: 'Public works department',
  contractorStatus: 'Work progress notice published',
  claimType: 'Resident observation',
  issueObserved: 'Repair progress information is not visible from the public road.',
  observationDate: '2026-12-29',
  sourceUrl: 'https://example.gov.in/works/notice',
  verifiedAt: '2026-12-29',
  status: 'observation-recorded',
};

describe('public works privacy and safety rules', () => {
  it('detects private contact and identity details', () => {
    expect(containsPrivateWorksData('contractor phone number')).toBe(true);
    expect(containsPrivateWorksData('bank account')).toBe(true);
  });
  it('rejects unsafe repair instructions', () => {
    expect(containsUnsafeRepairAdvice('Enter the drain to inspect it')).toBe(true);
    expect(validateEntry({ ...valid, issueObserved: 'Enter the drain to inspect it' }, workflow).issueObserved).toBeTruthy();
  });
  it('requires an official work reference for a contractor-failure finding', () => {
    expect(validateEntry({ ...valid, claimType: 'authority-confirmed contractor failure', workOrderReference: '', sourceUrl: '' }, workflow).claimType).toBeTruthy();
  });
  it('validates strict dates and HTTPS source metadata', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureSource('http://example.gov.in')).toBe(false);
  });
  it('requires area, asset, issue and observation date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['district', 'area', 'publicAsset', 'issueObserved', 'observationDate']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a neutral resident observation', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('public works escalation lifecycle', () => {
  it('detects duplicate reports by area, asset and date', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('marks missing and stale sources conservatively', () => {
    expect(classifyRecord({ ...valid, sourceUrl: '' }, workflow).state).toBe('unverified');
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('does not treat resident observation as an official contractor finding', () => {
    expect(classifyRecord(valid, workflow).label).toContain('no contractor finding');
  });
  it('requires a source before repair completion', () => {
    expect(canTransition({ ...valid, sourceUrl: '', status: 'repair-scheduled' }, 'repair-confirmed', workflow).allowed).toBe(false);
  });
  it('creates a local reference, not a repair order', () => {
    const record = createEntry(valid, 1, workflow);
    expect(record.localReference).toBe('LOCAL-WORKS-0001');
    expect(record.localOnly).toBe(true);
  });
  it('builds a draft that distinguishes observation from proof', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-WORKS-1' }, workflow)).toContain('not proof of contractor failure');
  });
  it('exports safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(publicWorksFixtures, workflow)).toContain('publicAsset');
    expect(publicWorksFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
