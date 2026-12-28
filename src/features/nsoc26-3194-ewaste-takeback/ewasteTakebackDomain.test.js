import { describe, expect, it } from 'vitest';
import {
  canonicalBrandKey,
  createCorrection,
  createFacilityCandidate,
  createHandoverReceipt,
  evaluateAuthorization,
  facilityDuplicateKey,
  filterFacilities,
  findDuplicateFacilities,
  getBatteryHandlingReminder,
  getSafeDataWipeReminder,
  mergeBrandAliases,
  normalizeFacilityName,
  resolveBrandAlias,
  validateFacilityCandidate,
  validateHandoverReceipt,
  validateSource,
} from './ewasteTakebackDomain';
import {
  addFacility,
  addReceipt,
  createEmptyWorkspace,
  exportWorkspace,
  importWorkspace,
  migrateWorkspace,
  readWorkspace,
  removeLocalRecord,
  workspaceCounts,
  writeWorkspace,
} from './ewasteTakebackRepository';
import {
  FACILITY_CANDIDATE_SCHEMA,
  HANDOVER_RECEIPT_SCHEMA,
  validateSchemaShape,
} from './ewasteTakebackSchemas';

const source = {
  type: 'spcb',
  publisher: 'State Pollution Control Board',
  url: 'https://example.gov.in/authorization/123',
  publishedAt: '2026-01-01',
  checkedAt: '2026-12-01',
};

const authorization = {
  status: 'valid',
  issuer: 'State Pollution Control Board',
  reference: 'AUTH-123',
  validUntil: '2027-12-31',
  checkedAt: '2026-12-01',
};

const candidateInput = {
  name: 'Example E-Waste Collection Centre Pvt Ltd',
  role: 'collection-centre',
  region: 'Example State',
  locality: 'Example City',
  categories: ['it-telecom', 'consumer-electronics'],
  brands: ['Example Brand'],
  source,
  authorization,
  notes: 'Candidate record for test coverage.',
};

describe('normalization and brand aliases', () => {
  it('normalizes facility names consistently across company suffixes', () => {
    expect(normalizeFacilityName('  Example Centre Pvt. Ltd. ')).toBe('example centre');
    expect(canonicalBrandKey('Acme® Electronics')).toBe('acme-electronics');
  });

  it('merges canonical brand names and aliases without claiming authorization', () => {
    const aliases = mergeBrandAliases([
      { canonicalBrand: 'Acme Electronics', aliases: ['ACME', 'Acme E.'] },
    ]);
    expect(aliases.get('acme')).toMatchObject({ canonicalBrand: 'Acme Electronics' });
    expect(resolveBrandAlias('Acme E.', [{ canonicalBrand: 'Acme Electronics', aliases: ['Acme E.'] }]).matched).toBe(true);
    expect(resolveBrandAlias('Unknown Brand').matched).toBe(false);
  });
});

describe('source provenance and facility candidates', () => {
  it('requires a publisher, HTTPS URL and publication and checked dates', () => {
    expect(validateSource(source)).toEqual([]);
    expect(validateSource({ type: 'unknown' })).toContain('Source URL must use HTTPS.');
    expect(validateSource({ ...source, url: 'http://example.gov.in' })).toContain('Source URL must use HTTPS.');
  });

  it('validates candidate role, region, locality and equipment categories', () => {
    expect(validateFacilityCandidate(candidateInput)).toEqual([]);
    expect(validateFacilityCandidate({ ...candidateInput, role: 'unlicensed-operator' })).toContain('Choose a supported facility role.');
    expect(validateFacilityCandidate({ ...candidateInput, categories: [] })).toContain('Choose at least one supported equipment category.');
  });

  it('creates a candidate as pending review and never as an approved directory record', () => {
    const result = createFacilityCandidate(candidateInput, 'facility-1');
    expect(result.ok).toBe(true);
    expect(result.record.submissionStatus).toBe('pending-review');
    expect(result.record.recordOrigin).toBe('community-candidate');
    expect(result.record.id).toBe('facility-1');
  });

  it('detects possible duplicate facilities after normalizing names and locations', () => {
    const first = createFacilityCandidate(candidateInput, 'facility-1').record;
    const second = createFacilityCandidate({
      ...candidateInput,
      name: 'Example E-Waste Collection Centre Limited',
    }, 'facility-2').record;
    expect(facilityDuplicateKey(first)).toBe(facilityDuplicateKey(second));
    expect(findDuplicateFacilities([first, second])).toHaveLength(1);
  });

  it('filters candidates by role, category, region, query and evidence state', () => {
    const record = createFacilityCandidate(candidateInput, 'facility-1').record;
    expect(filterFacilities([record], { query: 'example brand' })).toHaveLength(1);
    expect(filterFacilities([record], { role: 'recycler' })).toHaveLength(0);
    expect(filterFacilities([record], { category: 'it-telecom' })).toHaveLength(1);
    expect(filterFacilities([record], { region: 'Example State' })).toHaveLength(1);
  });
});

describe('authorization evidence', () => {
  it('does not treat missing authorization as valid', () => {
    expect(evaluateAuthorization({}).status).toBe('unknown');
  });

  it('requires issuer, reference, expiry and checked date', () => {
    expect(evaluateAuthorization({ authorization: { status: 'valid' } }).status).toBe('incomplete');
  });

  it('detects expired and stale authorization evidence', () => {
    expect(evaluateAuthorization({
      authorization: { ...authorization, validUntil: '2020-01-01' },
    }, Date.parse('2026-12-01')).status).toBe('expired');
    expect(evaluateAuthorization({
      authorization: { ...authorization, checkedAt: '2026-01-01' },
    }, Date.parse('2026-12-01')).status).toBe('stale');
  });

  it('distinguishes suspended, pending and current-dated source-entered evidence', () => {
    expect(evaluateAuthorization({ authorization: { status: 'suspended' } }).status).toBe('suspended');
    expect(evaluateAuthorization({ authorization: { status: 'pending' } }).status).toBe('pending');
    expect(evaluateAuthorization({ authorization }).status).toBe('evidence-current');
  });
});

describe('handover receipt and correction workflow', () => {
  const receiptInput = {
    facilityId: 'facility-1',
    handoverDate: '2026-12-28',
    category: 'it-telecom',
    condition: 'working',
    quantity: '2',
    unit: 'items',
    receiptReference: 'REC-7781',
    notes: 'Two laptops handed over.',
  };

  it('validates receipt fields and stores a private local receipt record', () => {
    expect(validateHandoverReceipt(receiptInput)).toEqual([]);
    const result = createHandoverReceipt(receiptInput, 'receipt-1');
    expect(result.ok).toBe(true);
    expect(result.receipt.storageScope).toBe('private-local');
    expect(result.receipt.publicDisclosure).toBe(false);
    expect(result.receipt.receiptReference).toBe('REC-7781');
  });

  it('allows a receipt when quantity is explicitly unknown', () => {
    const result = createHandoverReceipt({ ...receiptInput, unit: 'unknown', quantity: '' }, 'receipt-2');
    expect(result.ok).toBe(true);
    expect(result.receipt.quantity).toBeNull();
  });

  it('rejects invalid quantities, categories and oversized receipt references', () => {
    expect(validateHandoverReceipt({ ...receiptInput, quantity: '-2' })).toContain('Quantity must be a positive number.');
    expect(validateHandoverReceipt({ ...receiptInput, category: 'unknown-category' })).toContain('Choose an equipment category.');
    expect(validateHandoverReceipt({ ...receiptInput, receiptReference: 'R'.repeat(100 })).toContain('Receipt reference must be 80 characters or fewer.');
  });

  it('creates correction suggestions as pending review', () => {
    const result = createCorrection({ facilityId: 'facility-1', reason: 'duplicate', details: 'Same entrance appears twice.' }, 'correction-1');
    expect(result.ok).toBe(true);
    expect(result.correction.status).toBe('pending-review');
    expect(createCorrection({ facilityId: '', reason: 'invalid' }).ok).toBe(false);
  });
});

describe('schema validation', () => {
  it('checks required facility fields and enumerated roles', () => {
    expect(validateSchemaShape({
      name: 'Candidate',
      role: 'collection-centre',
      region: 'State',
      locality: 'City',
      categories: ['it-telecom'],
    }, FACILITY_CANDIDATE_SCHEMA)).toEqual([]);
    expect(validateSchemaShape({ name: 'Candidate', role: 'invalid' }, FACILITY_CANDIDATE_SCHEMA).length).toBeGreaterThan(0);
  });

  it('checks receipt shape and required references', () => {
    expect(validateSchemaShape({
      facilityId: 'facility-1',
      handoverDate: '2026-12-28',
      category: 'it-telecom',
      condition: 'working',
      quantity: 1,
      unit: 'items',
    }, HANDOVER_RECEIPT_SCHEMA)).toEqual([]);
  });
});

describe('local workspace persistence and migration', () => {
  it('starts with an empty, versioned workspace', () => {
    expect(createEmptyWorkspace()).toMatchObject({
      schemaVersion: 1,
      facilities: [],
      receipts: [],
      corrections: [],
    });
  });

  it('migrates an unversioned workspace into the current schema', () => {
    expect(migrateWorkspace({ facilities: [], receipts: [] }).schemaVersion).toBe(1);
  });

  it('adds and removes local facilities and receipts without publishing them', () => {
    const facility = createFacilityCandidate(candidateInput, 'facility-1').record;
    const receipt = createHandoverReceipt({
      facilityId: 'facility-1',
      handoverDate: '2026-12-28',
      category: 'it-telecom',
      condition: 'working',
      quantity: 1,
      unit: 'items',
    }, 'receipt-1').receipt;
    let workspace = addFacility(createEmptyWorkspace(), facility);
    workspace = addReceipt(workspace, receipt);
    expect(workspaceCounts(workspace)).toMatchObject({ facilities: 1, receipts: 1 });
    expect(removeLocalRecord(workspace, 'receipts', 'receipt-1').receipts).toHaveLength(0);
  });

  it('writes and reads a local workspace using browser storage', () => {
    const data = new Map();
    const storage = {
      getItem: (key) => data.get(key),
      setItem: (key, value) => data.set(key, value),
    };
    const result = writeWorkspace(createEmptyWorkspace(), storage);
    expect(result.ok).toBe(true);
    expect(readWorkspace(storage).workspace.schemaVersion).toBe(1);
  });

  it('reports malformed storage without throwing or overwriting the unreadable data', () => {
    const storage = {
      getItem: () => '{invalid json',
      setItem: () => {},
    };
    const result = readWorkspace(storage);
    expect(result.ok).toBe(false);
    expect(result.recovered).toBe(true);
    expect(result.message).toContain('could not be read');
  });

  it('exports a warning and merges imported records by stable identifiers', () => {
    const first = createFacilityCandidate(candidateInput, 'facility-1').record;
    const second = createFacilityCandidate({ ...candidateInput, name: 'Another Centre' }, 'facility-2').record;
    const exported = exportWorkspace({ ...createEmptyWorkspace(), facilities: [first] });
    const imported = importWorkspace({ ...createEmptyWorkspace(), facilities: [second] }, exported);
    expect(exported.warning).toContain('private');
    expect(imported.ok).toBe(true);
    expect(imported.workspace.facilities).toHaveLength(2);
  });

  it('keeps the battery and data-wipe safety reminders high-level', () => {
    expect(getBatteryHandlingReminder()).toContain('Do not puncture');
    expect(getSafeDataWipeReminder()).toContain('manufacturer');
    expect(getSafeDataWipeReminder()).not.toContain('crush');
  });
});
