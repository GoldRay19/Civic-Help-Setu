import { describe, expect, it } from 'vitest';
import {
  BATTERY_SAFETY_GUIDANCE,
  createFacilityCorrection,
  createReceiptExport,
  deduplicateFacilities,
  EWASTE_CATEGORIES,
  EWASTE_OFFICIAL_SOURCES,
  EWASTE_ROLES,
  filterFacilities,
  findProducerBrandMatches,
  getAuthorizationStatus,
  getBatteryBoundaryNotice,
  getFacilityDirectorySummary,
  getRoleBoundaryNotice,
  getSourceFreshness,
  normaliseBrandAlias,
  validateFacilityRecord,
  validateReceipt,
} from './ewasteTakebackService';

const validFacility = (overrides = {}) => ({
  id: 'facility-1',
  name: 'Example Collection Point',
  entityName: 'Example Registered Operator',
  roleId: 'collection-centre',
  state: 'Uttar Pradesh',
  address: 'Public industrial area, Ghaziabad',
  sourceUrl: 'https://example.gov.in/facility',
  categories: ['computers', 'telecom'],
  registrationNumber: 'REG-12345',
  status: 'unverified',
  verifiedAt: '',
  expiresAt: '',
  ...overrides,
});

const validReceipt = (overrides = {}) => ({
  handoverDate: '2026-12-28',
  facilityName: 'Example Producer Take-back',
  roleId: 'producer',
  reference: 'RCPT-2026-001',
  categoryId: 'computers',
  quantity: 2,
  unit: 'items',
  notes: '',
  ...overrides,
});

describe('e-waste role and source boundaries', () => {
  it('distinguishes producer, collection point, refurbisher and recycler', () => {
    expect(EWASTE_ROLES.map((role) => role.id)).toEqual([
      'producer',
      'collection-centre',
      'refurbisher',
      'recycler',
    ]);
    expect(EWASTE_ROLES.find((role) => role.id === 'collection-centre').description).toContain('not proof of independent CPCB registration');
  });

  it('does not describe a collection point as a separate CPCB registration category', () => {
    const notice = getRoleBoundaryNotice();
    expect(notice).toContain('manufacturer, producer, refurbisher and recycler');
    expect(notice).toContain('collection point');
    expect(notice).toContain('legal operator');
  });

  it('links the official CPCB portal, rules index, FAQ and state regulators', () => {
    const urls = EWASTE_OFFICIAL_SOURCES.map((source) => source.url);
    expect(urls).toContain('https://eprewaste.cpcb.gov.in/');
    expect(urls.some((url) => url.includes('faqewaste.pdf'))).toBe(true);
    expect(urls.some((url) => url.includes('cpcb.nic.in'))).toBe(true);
    expect(EWASTE_OFFICIAL_SOURCES.every((source) => source.url.startsWith('https://'))).toBe(true);
  });

  it('keeps battery waste on a separate CPCB portal and legal stream', () => {
    const batteryPortal = EWASTE_OFFICIAL_SOURCES.find((source) => source.id === 'battery-epr');
    expect(batteryPortal.url).toBe('https://eprbatterycpcb.in/');
    expect(getBatteryBoundaryNotice()).toContain('separate stream');
    expect(BATTERY_SAFETY_GUIDANCE.join(' ')).toContain('Do not puncture');
  });

  it('includes a distinct battery category rather than merging it into common e-waste', () => {
    const battery = EWASTE_CATEGORIES.find((category) => category.id === 'batteries');
    expect(battery.label).toContain('separate legal stream');
    expect(battery.examples).toContain('Battery Waste Management Rules');
  });

  it('reports source freshness without claiming live authorization', () => {
    const source = EWASTE_OFFICIAL_SOURCES[0];
    expect(getSourceFreshness(source).status).toBe('current');
    expect(getSourceFreshness({ ...source, verifiedAt: '2020-01-01' }).status).toBe('stale');
    expect(getSourceFreshness({ ...source, verifiedAt: 'bad-date' }).status).toBe('invalid');
    expect(getSourceFreshness(source).label).toContain('verify live record');
  });
});

describe('producer brand aliases', () => {
  it('normalises legal suffixes and punctuation', () => {
    expect(normaliseBrandAlias('Example Technologies Private Limited')).toBe('example technologies');
    expect(normaliseBrandAlias('Example Technologies Pvt. Ltd.')).toBe('example technologies');
    expect(normaliseBrandAlias('  Example-India Ltd  ')).toBe('example');
  });

  it('finds exact and partial matches from only the supplied producer records', () => {
    const producers = [
      { brand: 'Example Devices Private Limited', aliases: ['Example Devices', 'EDPL'] },
      { brand: 'North Star Electronics Ltd', aliases: ['North Star'] },
    ];
    expect(findProducerBrandMatches(producers, 'EDPL')).toHaveLength(1);
    expect(findProducerBrandMatches(producers, 'North Star')).toHaveLength(1);
    expect(findProducerBrandMatches(producers, 'Unknown Brand')).toHaveLength(0);
    expect(findProducerBrandMatches(producers, '')).toHaveLength(0);
  });
});

describe('facility record validation and authorization status', () => {
  it('accepts a complete candidate while keeping its submitted provenance explicit', () => {
    const result = validateFacilityRecord(validFacility());
    expect(result.ok).toBe(true);
    expect(result.record.status).toBe('unverified');
    expect(result.record.provenance).toContain('User-submitted');
  });

  it('rejects unsupported roles, non-HTTPS sources and unknown equipment categories', () => {
    const result = validateFacilityRecord(validFacility({
      roleId: 'broker',
      sourceUrl: 'http://untrusted.example',
      categories: ['unknown'],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('supported producer');
    expect(result.errors.join(' ')).toContain('HTTPS');
    expect(result.errors.join(' ')).toContain('equipment category');
  });

  it('rejects missing public address and malformed dates', () => {
    const result = validateFacilityRecord(validFacility({
      address: '',
      verifiedAt: '2026-02-31',
      expiresAt: '2026-13-01',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('public facility address');
    expect(result.errors.join(' ')).toContain('Verification date');
    expect(result.errors.join(' ')).toContain('Authorization expiry date');
  });

  it('rejects an expiry date earlier than verification', () => {
    const result = validateFacilityRecord(validFacility({
      verifiedAt: '2026-12-20',
      expiresAt: '2026-12-19',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('earlier than the verification date');
  });

  it('marks candidate and missing-registration records as unverified', () => {
    expect(getAuthorizationStatus(validFacility()).status).toBe('unverified');
    expect(getAuthorizationStatus(validFacility({ status: 'verified', registrationNumber: '' })).status).toBe('unverified');
    expect(getAuthorizationStatus(validFacility({ status: 'verified', verifiedAt: '' })).status).toBe('unverified');
  });

  it('detects expired authorization and closed or disputed facilities', () => {
    expect(getAuthorizationStatus(validFacility({
      status: 'verified',
      verifiedAt: '2026-12-01',
      expiresAt: '2026-12-20',
    }), '2026-12-28').status).toBe('expired');
    expect(getAuthorizationStatus(validFacility({ status: 'closed' })).status).toBe('closed');
    expect(getAuthorizationStatus(validFacility({ status: 'disputed' })).status).toBe('disputed');
  });

  it('does not accept a verified status without an explicit current registration reference', () => {
    const result = validateFacilityRecord(validFacility({
      status: 'verified',
      registrationNumber: '',
      verifiedAt: '2026-12-20',
    }));
    expect(result.ok).toBe(true);
    expect(getAuthorizationStatus(result.record).status).toBe('unverified');
  });
});

describe('directory filtering, duplicate detection and summary', () => {
  const records = [
    validFacility({ id: 'a', name: 'North Recycler', roleId: 'recycler', status: 'verified', verifiedAt: '2026-12-01' }),
    validFacility({ id: 'b', name: 'South Refurbisher', roleId: 'refurbisher', state: 'Delhi', categories: ['telecom'] }),
    validFacility({ id: 'c', name: 'Closed Point', status: 'closed' }),
  ];

  it('filters by state, role, category and free-text query', () => {
    expect(filterFacilities(records, { state: 'Delhi' }).map((item) => item.id)).toEqual(['b']);
    expect(filterFacilities(records, { roleId: 'recycler' }).map((item) => item.id)).toEqual(['a']);
    expect(filterFacilities(records, { categoryId: 'telecom' }).map((item) => item.id)).toEqual(['b']);
    expect(filterFacilities(records, { query: 'north recycler' }).map((item) => item.id)).toEqual(['a']);
  });

  it('filters by computed authorization status rather than trusting a label', () => {
    expect(filterFacilities(records, { status: 'verified', today: '2026-12-28' }).map((item) => item.id)).toEqual(['a']);
    expect(filterFacilities(records, { status: 'closed' }).map((item) => item.id)).toEqual(['c']);
  });

  it('deduplicates the same operator, address, state and role', () => {
    const duplicate = validFacility({ id: 'duplicate', name: 'Alias Name' });
    expect(deduplicateFacilities([records[0], records[0], duplicate])).toHaveLength(2);
  });

  it('summarises records by computed status', () => {
    const summary = getFacilityDirectorySummary(records, '2026-12-28');
    expect(summary.total).toBe(3);
    expect(summary.verified).toBe(1);
    expect(summary.closed).toBe(1);
    expect(summary.unverified).toBe(1);
    expect(summary.note).toContain('not official endorsements');
  });
});

describe('handover receipt validation and export', () => {
  it('accepts a safe receipt reference and returns a session-only record', () => {
    const result = validateReceipt(validReceipt());
    expect(result.ok).toBe(true);
    expect(result.receipt.retention).toBe('in-memory-only');
    expect(result.receipt.reference).toBe('RCPT-2026-001');
  });

  it('rejects invalid dates and unknown roles or categories', () => {
    const result = validateReceipt(validReceipt({
      handoverDate: '2026-02-31',
      roleId: 'unregistered-broker',
      categoryId: 'unknown',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('valid handover date');
    expect(result.errors.join(' ')).toContain('receiving role');
    expect(result.errors.join(' ')).toContain('equipment category');
  });

  it('rejects identity numbers, passwords, OTP and payment data in reference field', () => {
    for (const reference of ['123456789012', 'Aadhaar 1234', 'OTP-123', 'PAN details', 'CVV 222', 'account number 123']) {
      expect(validateReceipt(validReceipt({ reference })).ok).toBe(false);
    }
  });

  it('rejects non-positive quantity and unsupported units', () => {
    expect(validateReceipt(validReceipt({ quantity: 0 })).ok).toBe(false);
    expect(validateReceipt(validReceipt({ quantity: -3 })).ok).toBe(false);
    expect(validateReceipt(validReceipt({ unit: 'tonnes' })).ok).toBe(false);
  });

  it('exports only receipt details and strips delimiters and line breaks', () => {
    const result = validateReceipt(validReceipt({ facilityName: 'Facility | North\nWest' }));
    const output = createReceiptExport([result.receipt]);
    expect(output).toContain('Facility North West');
    expect(output).not.toContain('Facility | North');
    expect(output).toContain('RCPT-2026-001');
  });
});

describe('facility correction draft', () => {
  it('creates a draft but does not claim to submit it', () => {
    const result = createFacilityCorrection({
      facilityName: 'Example Recycler',
      issueType: 'expired-authorization',
      sourceUrl: 'https://example.gov.in/record',
      details: 'The public portal record shows an expiry date that has passed.',
    });
    expect(result.ok).toBe(true);
    expect(result.correction.status).toBe('draft-for-user-submission');
    expect(result.correction.notice).toContain('has not been sent');
  });

  it('rejects unsupported issue categories and insecure source links', () => {
    const result = createFacilityCorrection({
      facilityName: 'Example',
      issueType: 'accuse',
      sourceUrl: 'http://example.com',
      details: 'This is a sufficiently detailed correction.',
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('correction reason');
    expect(result.errors.join(' ')).toContain('HTTPS');
  });

  it('requires a factual description with a bounded length', () => {
    expect(createFacilityCorrection({
      facilityName: 'Example Facility',
      issueType: 'closed',
      details: 'short',
    }).ok).toBe(false);
    expect(createFacilityCorrection({
      facilityName: 'Example Facility',
      issueType: 'closed',
      details: 'x'.repeat(501),
    }).ok).toBe(false);
  });
});
