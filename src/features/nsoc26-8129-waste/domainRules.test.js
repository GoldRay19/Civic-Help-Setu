import { describe, expect, it } from 'vitest';
import {
  buildDraft, buildExport, canTransition, classifyRecord, containsPrivateWasteData,
  containsUnsafeHandlingAdvice, createEntry, findDuplicate, secureUrl, validDate, validateEntry,
} from './domainRules';
import { wasteFixtures } from './domainFixtures';

const workflow = {
  domainKey: 'waste-collection',
  maxAgeDays: 14,
  draftTitle: 'Waste collection escalation note',
  duplicateKeys: ['serviceArea', 'wasteStream', 'collectionPoint', 'observedDate'],
  exportFields: ['localReference', 'serviceArea', 'wasteStream', 'collectionPoint', 'issueType', 'operatorAuthorisation', 'authority', 'sourceUrl', 'verifiedAt', 'status'],
  fields: [
    { name: 'serviceArea', required: true, maxLength: 100 },
    { name: 'wasteStream', required: true, type: 'select', options: ['Municipal solid waste', 'Biomedical waste'] },
    { name: 'collectionPoint', required: true, maxLength: 120 },
    { name: 'issueType', required: true, type: 'select', options: ['Missed public collection', 'Authorised collection confirmation required', 'Published collection notice needs review'] },
    { name: 'operatorAuthorisation', required: true, type: 'select', options: ['not-applicable', 'awaiting-confirmation', 'confirmed-by-authority'] },
    { name: 'observedDate', required: true, type: 'date' },
    { name: 'publicSummary', required: true, maxLength: 240 },
    { name: 'authority', required: false, maxLength: 120 },
    { name: 'sourceUrl', required: false, type: 'url' },
    { name: 'verifiedAt', required: false, type: 'date' },
    { name: 'status', required: true, type: 'select', options: ['draft', 'authority-review', 'operator-confirmed', 'collection-scheduled', 'collected', 'withdrawn', 'unverified'] },
  ],
  transitions: {
    draft: ['authority-review', 'unverified'],
    'authority-review': ['operator-confirmed', 'withdrawn'],
    'operator-confirmed': ['collection-scheduled', 'withdrawn'],
    'collection-scheduled': ['collected', 'withdrawn'],
    collected: [],
    unverified: ['authority-review'],
    withdrawn: [],
  },
};
const valid = {
  serviceArea: 'Example district',
  wasteStream: 'Biomedical waste',
  collectionPoint: 'Example public health facility category',
  issueType: 'Authorised collection confirmation required',
  operatorAuthorisation: 'confirmed-by-authority',
  observedDate: '2026-12-29',
  publicSummary: 'Public collection status requires authority confirmation.',
  authority: 'District authority',
  sourceUrl: 'https://example.gov.in/waste/notice',
  verifiedAt: '2026-12-29',
  status: 'authority-review',
};

describe('waste stream privacy and safety rules', () => {
  it('detects patient identifiers and credentials', () => {
    expect(containsPrivateWasteData('patient name')).toBe(true);
    expect(containsPrivateWasteData('OTP 123456')).toBe(true);
  });
  it('rejects instructions to handle or dispose of biomedical waste', () => {
    expect(containsUnsafeHandlingAdvice('Open the bag and sort biomedical waste')).toBe(true);
    expect(validateEntry({ ...valid, publicSummary: 'Open the bag and sort biomedical waste' }, workflow).publicSummary).toBeTruthy();
  });
  it('requires authority-confirmed operators for biomedical waste', () => {
    expect(validateEntry({ ...valid, operatorAuthorisation: 'awaiting-confirmation' }, workflow).operatorAuthorisation).toBeTruthy();
  });
  it('validates date and HTTPS source metadata', () => {
    expect(validDate('2026-02-31')).toBe(false);
    expect(secureUrl('http://example.gov.in')).toBe(false);
  });
  it('requires a broad area, waste stream, point and observation date', () => {
    const errors = validateEntry({}, workflow);
    for (const key of ['serviceArea', 'wasteStream', 'collectionPoint', 'observedDate']) expect(errors[key]).toBeTruthy();
  });
  it('accepts a source-backed and authorised record', () => {
    expect(validateEntry(valid, workflow)).toEqual({});
  });
});

describe('waste escalation and collection lifecycle', () => {
  it('detects duplicate area, waste stream, point and date records', () => {
    expect(findDuplicate(valid, [valid], workflow)).toBeTruthy();
    expect(findDuplicate(valid, [], workflow)).toBeNull();
  });
  it('keeps unconfirmed biomedical operator records unverified', () => {
    expect(classifyRecord({ ...valid, operatorAuthorisation: 'awaiting-confirmation' }, workflow).state).toBe('unverified');
  });
  it('marks stale sources for authority review', () => {
    expect(classifyRecord({ ...valid, verifiedAt: '2026-01-01' }, workflow, '2026-12-30').state).toBe('stale');
  });
  it('prevents collection scheduling before operator confirmation', () => {
    expect(canTransition({ ...valid, operatorAuthorisation: 'awaiting-confirmation', status: 'operator-confirmed' }, 'collection-scheduled', workflow).allowed).toBe(false);
  });
  it('constrains collection transitions', () => {
    expect(canTransition({ ...valid, status: 'collected' }, 'collection-scheduled', workflow).allowed).toBe(false);
  });
  it('creates a local-only record reference', () => {
    const record = createEntry(valid, 2, workflow);
    expect(record.localReference).toBe('LOCAL-WASTE-0002');
    expect(record.localOnly).toBe(true);
  });
  it('builds a note with a no-handling safety boundary', () => {
    expect(buildDraft({ ...valid, localReference: 'LOCAL-WASTE-1' }, workflow)).toContain('Do not handle');
  });
  it('exports formula-safe CSV and uses synthetic fixtures', () => {
    expect(buildExport(wasteFixtures, workflow)).toContain('wasteStream');
    expect(wasteFixtures.every((record) => record.id.startsWith('sample-'))).toBe(true);
  });
});
