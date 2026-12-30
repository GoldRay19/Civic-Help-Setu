import { describe, expect, it } from 'vitest';
import {
  CD_MATERIALS,
  CD_ROLE_GUIDANCE,
  createBookingChecklist,
  createDumpingReport,
  createFacilityLead,
  createReceipt,
  evaluateFacilityState,
  evaluateFee,
  filterFacilities,
  findFacilityDuplicates,
  getCdwAreaSources,
  getCdwGuideArea,
  resolveCdwServiceArea,
  validateFeeRecord,
  validateOfficialSource,
} from './cdWasteDirectoryService';

const source = {
  publisher: 'Municipal Corporation',
  url: 'https://example.gov.in/cdw/fees',
  effectiveFrom: '2026-04-01',
  checkedAt: '2026-12-01',
};

const facilityInput = {
  name: 'Authorized Debris Drop-off Example',
  city: 'Example City',
  address: 'Industrial estate public gate',
  materials: ['concrete', 'bricks-tiles'],
  status: 'open',
  bookingInstructions: 'Book through the municipal portal.',
  operatingConditions: 'Vehicle entry subject to weight check.',
  quantityLimit: 'Confirm per booking',
  source,
};

describe('C&D waste facility directory', () => {
  it('keeps service-area boundaries explicit and does not map unknown localities', () => {
    expect(resolveCdwServiceArea('mumbai-mcgm', 'Mumbai').status).toBe('within_selected_area');
    expect(resolveCdwServiceArea('mumbai-mcgm', 'Delhi').status).toBe('outside_selected_area');
    expect(resolveCdwServiceArea('delhi-mcd', 'Unlisted Ward 99').status).toBe('unverified');
    expect(getCdwGuideArea('unknown-area').id).toBe('other');
  });

  it('marks collection providers unavailable and carries dated official sources and role duties', () => {
    expect(getCdwGuideArea('delhi-mcd').providerStatus).toBe('unavailable');
    expect(getCdwAreaSources('delhi-mcd').map((item) => item.url)).toContain('https://mcdonline.nic.in/portal/feedback');
    expect(getCdwAreaSources('national').some((item) => item.effectiveFrom === '2026-04-01')).toBe(true);
    expect(CD_ROLE_GUIDANCE.map((item) => item.rule)).toContain('Rule 10');
    expect(CD_ROLE_GUIDANCE.find((item) => item.role.startsWith('Bulk waste')).summary).toContain('20,000 m²');
  });

  it('requires provenance for official facility and fee records', () => {
    expect(validateOfficialSource(source)).toEqual([]);
    expect(validateOfficialSource({ ...source, url: 'http://example.gov.in' })).toContain('Official source URL must use HTTPS.');
  });

  it('validates and stores community facility leads separately from official facilities', () => {
    const result = createFacilityLead(facilityInput, 'facility-1');
    expect(result.ok).toBe(true);
    expect(result.record.origin).toBe('community-submitted');
    expect(result.record.leadState).toBe('community-lead');
    expect(createFacilityLead({ ...facilityInput, materials: [] }).ok).toBe(false);
  });

  it('evaluates facility closures and stale operating status', () => {
    expect(evaluateFacilityState({ status: 'closed' }).status).toBe('closed');
    expect(evaluateFacilityState({ status: 'temporarily-closed' }).status).toBe('temporarily-closed');
    expect(evaluateFacilityState({ status: 'open', source: { url: source.url, checkedAt: '2020-01-01' } }).status).toBe('stale');
    expect(evaluateFacilityState({ status: 'unknown' }).status).toBe('unknown');
  });

  it('requires fee amount, unit, currency, effective date and source before displaying a charge', () => {
    expect(evaluateFee(null).status).toBe('unknown');
    expect(validateFeeRecord({ amount: 50, currency: 'INR', unit: 'per trip', source })).toEqual([]);
    expect(evaluateFee({ amount: 50, currency: 'INR', unit: 'per trip', source }).status).toBe('current');
    expect(evaluateFee({ amount: 50, currency: 'INR', unit: 'per trip', source: { ...source, effectiveFrom: '2028-01-01' } }, '2026-12-28').status).toBe('out-of-range');
  });

  it('detects duplicate facilities by normalized name and locality', () => {
    const first = createFacilityLead(facilityInput, 'one').record;
    const second = createFacilityLead({ ...facilityInput, name: 'Authorized Debris Drop-off Example' }, 'two').record;
    expect(findFacilityDuplicates([first, second])).toHaveLength(1);
  });

  it('filters facility leads by name, material and status', () => {
    const record = createFacilityLead(facilityInput, 'one').record;
    expect(filterFacilities([record], { query: 'industrial estate' })).toHaveLength(1);
    expect(filterFacilities([record], { material: 'concrete' })).toHaveLength(1);
    expect(filterFacilities([record], { status: 'closed' })).toHaveLength(0);
  });
});

describe('booking preparation and receipts', () => {
  it('creates a material-specific preparation checklist', () => {
    const items = createBookingChecklist(['concrete', 'glass']);
    expect(items.some((item) => item.id === 'material-concrete')).toBe(true);
    expect(items.some((item) => item.id === 'material-glass')).toBe(true);
    expect(items.some((item) => item.id === 'exclude-hazardous')).toBe(true);
  });

  it('validates and saves a private booking receipt', () => {
    const result = createReceipt({
      facilityId: 'facility-1',
      date: '2026-12-28',
      reference: 'BOOK-2026-101',
      notes: 'Two loads collected.',
    }, 'receipt-1');
    expect(result.ok).toBe(true);
    expect(result.receipt.privateLocal).toBe(true);
    expect(createReceipt({ facilityId: '', date: 'bad', reference: '' }).ok).toBe(false);
  });

  it('creates an official-reporting draft for public illegal dumping locations', () => {
    const result = createDumpingReport({
      locality: 'Ward 4 public road',
      locationType: 'roadside',
      observedAt: '2026-12-28',
      details: 'Mixed debris beside the drain.',
    }, 'draft-1');
    expect(result.ok).toBe(true);
    expect(result.report.status).toBe('draft-for-official-reporting');
    expect(createDumpingReport({ locality: '', locationType: 'private-home', observedAt: 'bad' }).ok).toBe(false);
  });

  it('keeps the material taxonomy stable and explicit', () => {
    expect(CD_MATERIALS.map((item) => item.value)).toContain('mixed');
    expect(CD_MATERIALS.map((item) => item.value)).toContain('gypsum');
  });
});
