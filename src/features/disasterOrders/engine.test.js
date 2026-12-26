import { describe, expect, it } from 'vitest';
import { GOVERNMENT_ORDERS } from './orders.js';
import {
  buildCitationCsv,
  buildCitationJson,
  buildOrderIndex,
  buildPlainTextSummary,
  compareOrdersAcrossFY,
  daysBetween,
  detectSensitiveData,
  filterOrders,
  findOverlappingCategories,
  formatCitation,
  getAmendmentChain,
  getEffectiveStatus,
  getOrderFreshness,
  isOrderEffectiveOn,
  isValidHttpsUrl,
  parseIsoDate,
  redactSensitiveNotes,
  retrieveOrdersWithStatus,
  validateOrderDataset,
  validateOrderRecord,
} from './engine.js';

describe('disasterOrders dataset & validation', () => {
  it('validates the bundled GOVERNMENT_ORDERS dataset with zero errors or duplicate IDs', () => {
    const result = validateOrderDataset(GOVERNMENT_ORDERS);
    expect(result.valid).toBe(true);
    expect(result.invalidRecords).toEqual([]);
    expect(result.duplicateIds).toEqual([]);
  });

  it('rejects non-HTTPS source URLs, invalid dates, negative amounts, and unflagged retrospective dates', () => {
    const bad = {
      id: 'bad-order',
      orderNumber: 'GO-001',
      title: 'Invalid test order',
      issuingAuthority: 'Test Authority',
      jurisdictionLevel: 'state',
      sourceUrl: 'http://insecure.example.gov.in/',
      publicationDate: '2026-06-01',
      effectiveDate: '2026-01-01',
      effectiveEndDate: '2025-12-31',
      lastVerifiedDate: '2026-02-30',
      isRetrospective: false,
      disasterTypes: [],
      financialYear: 'FY 2026-27',
      categories: [{ id: 'c1', label: 'Cat 1', amount: -50, sourceRef: '' }],
    };

    const res = validateOrderRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).toContain('https://');
    expect(res.errors.join(' ')).toContain('lastVerifiedDate');
    expect(res.errors.join(' ')).toContain('effectiveEndDate');
    expect(res.errors.join(' ')).toContain('isRetrospective');
    expect(res.errors.join(' ')).toContain('disasterType');
    expect(res.errors.join(' ')).toContain('sourceRef');
    expect(res.errors.join(' ')).toContain('non-negative');
  });

  it('handles null/non-object inputs safely', () => {
    expect(validateOrderRecord(null).valid).toBe(false);
    expect(validateOrderDataset(null).valid).toBe(false);
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('not-a-date')).toBeNull();
    expect(isValidHttpsUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('date boundaries, retrospective orders, and freshness', () => {
  const mha2015 = GOVERNMENT_ORDERS.find((o) => o.id === 'mha-sdrf-2015');
  const mha2022 = GOVERNMENT_ORDERS.find((o) => o.id === 'mha-sdrf-2022');
  const mhaRR2024 = GOVERNMENT_ORDERS.find((o) => o.id === 'mha-rr-2024');
  const localChannel = GOVERNMENT_ORDERS.find((o) => o.id === 'local-district-intake-channel');

  it('evaluates inclusive effective-date boundaries cleanly', () => {
    expect(isOrderEffectiveOn(mha2015, '2015-04-07')).toBe(false);
    expect(isOrderEffectiveOn(mha2015, '2015-04-08')).toBe(true);
    expect(isOrderEffectiveOn(mha2015, '2022-10-09')).toBe(true);
    expect(isOrderEffectiveOn(mha2015, '2022-10-10')).toBe(false);
    expect(isOrderEffectiveOn(mha2022, '2022-10-10')).toBe(true);
  });

  it('computes daysBetween accurately and detects retrospective active vs expired periods', () => {
    expect(daysBetween('2026-12-20', '2026-12-26')).toBe(6);
    expect(daysBetween('bad', '2026-12-26')).toBeNull();

    expect(getEffectiveStatus(mha2015, '2020-01-01')).toBe('superseded');
    expect(getEffectiveStatus(mhaRR2024, '2024-06-01')).toBe('retrospective_active');
    expect(getEffectiveStatus(mhaRR2024, '2024-03-31')).toBe('upcoming');
    expect(getEffectiveStatus(mhaRR2024, '2026-12-26')).toBe('expired_period');
    expect(getEffectiveStatus(mha2022, '2025-12-01')).toBe('active');
  });

  it('flags fresh, stale, unavailable, and future-date sources', () => {
    expect(getOrderFreshness(mha2022, '2026-12-26').status).toBe('fresh');
    expect(getOrderFreshness(mhaRR2024, '2026-12-26').status).toBe('stale');
    expect(getOrderFreshness(localChannel, '2026-12-26').status).toBe('unavailable');
    expect(getOrderFreshness(mha2022, '2026-01-01').status).toBe('future_date');
    expect(getOrderFreshness(null).status).toBe('unknown');
  });
});

describe('indexing, filtering, jurisdiction behavior, and amendment chains', () => {
  it('indexes orders by authority, disaster type, financial year, and state code', () => {
    const index = buildOrderIndex(GOVERNMENT_ORDERS);
    expect(index.stateCodes).toEqual(expect.arrayContaining(['IN', 'MH', 'OD', 'UP']));
    expect(index.financialYears).toEqual(
      expect.arrayContaining(['FY 2015-16', 'FY 2022-23', 'FY 2024-25', 'FY 2026-27'])
    );
    expect(index.byDisasterType.flood).toContain('mha-sdrf-2022');
  });

  it('filters by jurisdiction, state, disaster type, retrospective flag, effective date, and search', () => {
    expect(filterOrders(GOVERNMENT_ORDERS, { jurisdictionLevel: 'state' }).map((o) => o.id)).toEqual(
      expect.arrayContaining([
        'up-rahat-state-companion',
        'od-osdma-state-companion',
        'mh-rfd-state-companion',
      ])
    );
    expect(filterOrders(GOVERNMENT_ORDERS, { stateCode: 'OD' }).map((o) => o.id)).toEqual([
      'od-osdma-state-companion',
    ]);
    expect(
      filterOrders(GOVERNMENT_ORDERS, { effectiveStatus: 'retrospective' }).map((o) => o.id)
    ).toEqual(['mha-rr-2024']);
    expect(
      filterOrders(GOVERNMENT_ORDERS, { effectiveOnDate: '2018-07-15' }).map((o) => o.id)
    ).toEqual(['mha-sdrf-2015']);
    expect(filterOrders(GOVERNMENT_ORDERS, { query: '33-03/2020' }).map((o) => o.id)).toEqual([
      'mha-sdrf-2022',
    ]);
    expect(filterOrders(GOVERNMENT_ORDERS, { onlyFlagged: true }).length).toBeGreaterThan(0);
  });

  it('resolves predecessor, successor, and amending orders without looping on cycles', () => {
    const chain2022 = getAmendmentChain('mha-sdrf-2022', GOVERNMENT_ORDERS);
    expect(chain2022.predecessors.map((o) => o.id)).toEqual(['mha-sdrf-2015']);
    expect(chain2022.amendments.map((o) => o.id)).toEqual(['mha-rr-2024']);
    expect(chain2022.successors).toEqual([]);

    const chain2015 = getAmendmentChain('mha-sdrf-2015', GOVERNMENT_ORDERS);
    expect(chain2015.successors.map((o) => o.id)).toEqual(['mha-sdrf-2022']);

    const cyclic = [
      { id: 'a', supersedesId: 'b', supersededById: 'b', amendedByIds: [] },
      { id: 'b', supersedesId: 'a', supersededById: 'a', amendedByIds: [] },
    ];
    const cyclicChain = getAmendmentChain('a', cyclic);
    expect(cyclicChain.predecessors.map((o) => o.id)).toEqual(['b']);
    expect(cyclicChain.successors.map((o) => o.id)).toEqual(['b']);
  });
});

describe('revised rates comparison and overlapping assistance categories', () => {
  const mha2015 = GOVERNMENT_ORDERS.find((o) => o.id === 'mha-sdrf-2015');
  const mha2022 = GOVERNMENT_ORDERS.find((o) => o.id === 'mha-sdrf-2022');

  it('compares FY 2015-16 vs FY 2022-23 revised rates without mixing nominal totals', () => {
    const cmp = compareOrdersAcrossFY(mha2015, mha2022);
    expect(cmp.ok).toBe(true);
    expect(cmp.sameFinancialYear).toBe(false);
    expect(cmp.mixingBlocked).toBe(true);
    expect(cmp.nominalWarning).toContain('NEVER summed');

    const cropRainfed = cmp.rows.find((r) => r.categoryId === 'crop_rainfed');
    expect(cropRainfed.base.amount).toBe(6800);
    expect(cropRainfed.revised.amount).toBe(8500);
    expect(cropRainfed.nominalChange).toBe(1700);
    expect(cropRainfed.percentChange).toBe(25);

    const disability = cmp.rows.find((r) => r.categoryId === 'disability_40_60');
    expect(disability.base.amount).toBe(59100);
    expect(disability.revised.amount).toBe(74000);

    const death = cmp.rows.find((r) => r.categoryId === 'ex_gratia_death');
    expect(death.changeLabel).toContain('Unchanged');
  });

  it('blocks direct numeric delta when units differ', () => {
    const a = {
      ...mha2015,
      categories: [{ id: 'x', label: 'X', amount: 100, unit: 'per hectare', amountDisplay: '₹100', sourceRef: 'r1' }],
    };
    const b = {
      ...mha2022,
      categories: [{ id: 'x', label: 'X', amount: 200, unit: 'per family', amountDisplay: '₹200', sourceRef: 'r2' }],
    };
    const cmp = compareOrdersAcrossFY(a, b);
    expect(cmp.rows[0].unitMismatch).toBe(true);
    expect(cmp.rows[0].nominalChange).toBeNull();
  });

  it('detects overlapping assistance categories (Ayushman Bharat, PMFBY, state top-up, R&R)', () => {
    const overlaps = findOverlappingCategories(mha2022).map((r) => r.id);
    expect(overlaps).toEqual(
      expect.arrayContaining([
        'sdrf-vs-ayushman',
        'sdrf-crop-vs-pmfby',
        'death-exgratia-vs-state-topup',
        'housing-vs-recovery-window',
      ])
    );
  });
});

describe('privacy redaction, exports, and retrieval failure handling', () => {
  const mha2022 = GOVERNMENT_ORDERS.find((o) => o.id === 'mha-sdrf-2022');

  it('detects and redacts Aadhaar, PAN, email, phone, and IFSC patterns', () => {
    const sample =
      'Aadhaar 1234 5678 9012, PAN ABCDE1234F, email test@example.com, phone 9876543210, IFSC SBIN0001234';
    const found = detectSensitiveData(sample);
    expect(found.length).toBeGreaterThanOrEqual(5);
    const redacted = redactSensitiveNotes(sample);
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('SBIN0001234');
  });

  it('formats citations, JSON, CSV (with formula injection guard), and plain-text summaries', () => {
    expect(formatCitation(mha2022, '2026-12-26')).toContain('F.No. 33-03/2020-NDM-I');
    const json = JSON.parse(buildCitationJson([mha2022], '2026-12-26'));
    expect(json.count).toBe(1);
    expect(json.disclaimer).toContain('Does not guarantee');

    const malicious = { ...mha2022, title: '=CMD|calc!A0' };
    const csv = buildCitationCsv([malicious], '2026-12-26');
    expect(csv).toContain("'=CMD|calc!A0");

    const summary = buildPlainTextSummary(mha2022, '2026-12-26', 'hi');
    expect(summary).toContain('pending_human_review');
    expect(summary).toContain('https://ndmindia.mha.gov.in/');
  });

  it('returns empty and error states from retrieveOrdersWithStatus', async () => {
    const emptyRes = await retrieveOrdersWithStatus(async () => []);
    expect(emptyRes.state).toBe('empty');

    const failRes = await retrieveOrdersWithStatus(async () => {
      throw new Error('Network offline');
    });
    expect(failRes.state).toBe('error');
    expect(failRes.error).toContain('Network offline');

    const invalidRes = await retrieveOrdersWithStatus(async () => [{ id: 'broken' }]);
    expect(invalidRes.state).toBe('error');
    expect(invalidRes.error).toContain('validation failed');
  });
});
