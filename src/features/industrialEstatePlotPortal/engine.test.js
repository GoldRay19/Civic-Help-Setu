import { describe, it, expect } from 'vitest';
import {
  buildComparisonRows,
  buildFilterFacets,
  diffDaysIso,
  enrichCatalog,
  enrichEstate,
  evaluateApplicationWindow,
  evaluateInventory,
  filterEstates,
  parseIsoDateUtc,
  resolveNoticeChain,
  validateEstateRecord,
  validateOfficialUrl,
} from './engine.js';
import { getEstateCatalog } from './catalog.js';

describe('date parsing, boundaries, and official URL validation', () => {
  it('parses valid ISO dates and rejects invalid calendar dates including non-leap Feb 29', () => {
    expect(parseIsoDateUtc('2024-02-29')).not.toBeNull();
    expect(parseIsoDateUtc('2026-02-29')).toBeNull();
    expect(parseIsoDateUtc('2026-13-01')).toBeNull();
    expect(parseIsoDateUtc('26-12-2026')).toBeNull();
    expect(diffDaysIso('2026-12-01', '2026-12-31')).toBe(30);
    expect(diffDaysIso('2024-02-28', '2024-03-01')).toBe(2);
  });

  it('validates HTTPS .gov.in and .nic.in official URLs strictly', () => {
    expect(validateOfficialUrl('https://gidc.gujarat.gov.in/').valid).toBe(true);
    expect(validateOfficialUrl('https://niveshmitra.up.nic.in/').valid).toBe(true);
    expect(validateOfficialUrl('http://gidc.gujarat.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://example.com/notice').valid).toBe(false);
    expect(validateOfficialUrl('not-a-url').valid).toBe(false);
  });

  it('treats application window open and close dates as inclusive boundaries', () => {
    const src = {
      retrievalStatus: 'verified',
      linkStatus: 'ok',
      applicationWindow: {
        openDate: '2026-11-01',
        originalCloseDate: '2026-12-31',
        effectiveCloseDate: '2026-12-31',
      },
    };
    const chain = resolveNoticeChain([]);

    expect(evaluateApplicationWindow(src, chain, '2026-10-31').status).toBe('upcoming');
    expect(evaluateApplicationWindow(src, chain, '2026-11-01').status).toBe('open');
    expect(evaluateApplicationWindow(src, chain, '2026-12-31').status).toBe('open');
    expect(evaluateApplicationWindow(src, chain, '2027-01-01').status).toBe('closed');
  });
});

describe('record validation, inventory guards, and notice version chains', () => {
  it('validates every record in the shipped catalog with zero schema or privacy errors', () => {
    const catalog = getEstateCatalog();
    expect(catalog.length).toBeGreaterThanOrEqual(6);
    for (const estate of catalog) {
      const check = validateEstateRecord(estate);
      expect(check.valid).toBe(true);
      expect(check.errors).toEqual([]);
    }
  });

  it('flags missing required disclosure metadata and forbidden applicant fields', () => {
    const bad = {
      sourceRecord: {
        id: 'bad-1',
        name: 'Incomplete Estate',
        applicantName: 'Should Fail',
      },
    };
    const check = validateEstateRecord(bad);
    expect(check.valid).toBe(false);
    expect(check.errors.join(' ')).toContain('Forbidden private field');
    expect(check.errors.join(' ')).toContain('jurisdiction');
    expect(check.errors.join(' ')).toContain('sourceUrl');
    expect(check.errors.join(' ')).toContain('effectiveDate');
    expect(check.errors.join(' ')).toContain('publicationDate');
    expect(check.errors.join(' ')).toContain('lastVerifiedDate');
  });

  it('withholds inventory when unpublished, stale (>90 days), future-dated, or cancelled', () => {
    const emptyChain = resolveNoticeChain([]);
    const cancelledChain = resolveNoticeChain([
      {
        id: 'c1',
        noticeSeriesId: 'S1',
        version: '2.0',
        noticeType: 'cancellation_notice',
        title: 'Cancelled',
        publicationDate: '2026-12-01',
        effectiveDate: '2026-12-01',
      },
    ]);

    expect(
      evaluateInventory({ publishedPlotInventory: null }, emptyChain, '2026-12-26').hasCurrentData
    ).toBe(false);

    const exactBoundary = evaluateInventory(
      { publishedPlotInventory: { availablePlots: 10, lastVerifiedDate: '2026-09-27' } },
      emptyChain,
      '2026-12-26'
    );
    expect(exactBoundary.hasCurrentData).toBe(true); // 90 days exact

    const stale = evaluateInventory(
      { publishedPlotInventory: { availablePlots: 10, lastVerifiedDate: '2026-09-26' } },
      emptyChain,
      '2026-12-26'
    );
    expect(stale.hasCurrentData).toBe(false);
    expect(stale.isStale).toBe(true);
    expect(stale.availablePlots).toBeNull();

    const future = evaluateInventory(
      { publishedPlotInventory: { availablePlots: 10, lastVerifiedDate: '2027-01-10' } },
      emptyChain,
      '2026-12-26'
    );
    expect(future.hasCurrentData).toBe(false);
    expect(future.status).toBe('future_date_anomaly');

    const cancelled = evaluateInventory(
      { publishedPlotInventory: { availablePlots: 10, lastVerifiedDate: '2026-12-20' } },
      cancelledChain,
      '2026-12-26'
    );
    expect(cancelled.hasCurrentData).toBe(false);
    expect(cancelled.status).toBe('cancelled');
  });

  it('tracks corrigenda, deadline extensions, revised criteria, cancellations, and conflicts', () => {
    const catalog = getEstateCatalog();
    const enriched = enrichCatalog(catalog, { asOfDate: '2026-12-26', areaUnit: 'sqm' });

    const saykha = enriched.find((e) => e.id === 'ind-gj-saykha-corrigendum');
    expect(saykha.noticeChain.hasCorrection).toBe(true);
    expect(saykha.noticeChain.hasExtension).toBe(true);
    expect(saykha.window.status).toBe('extended');
    expect(saykha.window.effectiveCloseDate).toBe('2027-01-20');
    expect(saykha.noticeChain.supersededNotices.length).toBe(2);

    const oragadam = enriched.find((e) => e.id === 'ind-tn-oragadam-cancelled');
    expect(oragadam.noticeChain.isCancelled).toBe(true);
    expect(oragadam.window.status).toBe('cancelled');
    expect(oragadam.inventory.hasCurrentData).toBe(false);
    expect(oragadam.health.overallStatus).toBe('cancelled');

    const harohalli = enriched.find((e) => e.id === 'ind-ka-harohalli-revised');
    expect(harohalli.noticeChain.hasRevisedCriteria).toBe(true);
    expect(harohalli.noticeChain.activeNotice.version).toBe('2.0');

    const kursi = enriched.find((e) => e.id === 'ind-up-kursi-phased');
    expect(kursi.sourceRecord.isPhased).toBe(true);
    expect(kursi.sourceRecord.phases.length).toBe(2);
    expect(kursi.sourceRecord.phases[1].availablePlots).toBeNull();

    const bhiwadi = enriched.find((e) => e.id === 'ind-rj-bhiwadi-stale-broken');
    expect(bhiwadi.health.overallStatus).toBe('broken_link');
    expect(bhiwadi.health.isUnavailable).toBe(true);
    expect(bhiwadi.health.isStale).toBe(true);
    expect(bhiwadi.inventory.hasCurrentData).toBe(false);

    // Detect conflicting active notices in same series
    const conflictingChain = resolveNoticeChain([
      {
        id: 'n1',
        noticeSeriesId: 'CONF-1',
        version: '1.0',
        noticeType: 'original_notice',
        publicationDate: '2026-11-01',
        effectiveCloseDate: '2026-12-15',
      },
      {
        id: 'n2',
        noticeSeriesId: 'CONF-1',
        version: '1.1',
        noticeType: 'corrigendum',
        publicationDate: '2026-11-10',
        effectiveCloseDate: '2026-12-30',
        supersedesNoticeId: null,
      },
    ]);
    expect(conflictingChain.conflicts.length).toBe(1);
    expect(conflictingChain.conflicts[0].field).toBe('effectiveCloseDate');
  });

  it('filters by authority, jurisdiction, district, category, health, and current inventory', () => {
    const enriched = enrichCatalog(getEstateCatalog(), { asOfDate: '2026-12-26' });
    const facets = buildFilterFacets(enriched);
    expect(facets.jurisdictions).toContain('IN-MH');
    expect(facets.jurisdictions).toContain('IN-GJ');

    expect(filterEstates(enriched, { jurisdiction: 'IN-MH' }).length).toBe(2);
    expect(filterEstates(enriched, { authority: 'GIDC' }).length).toBe(1);
    expect(filterEstates(enriched, { district: 'Ramanagara' }).length).toBe(1);
    expect(filterEstates(enriched, { category: 'Food Processing' }).length).toBe(1);
    expect(filterEstates(enriched, { healthStatus: 'broken_link' }).length).toBe(1);
    expect(filterEstates(enriched, { search: 'Oragadam' }).length).toBe(1);
    expect(filterEstates(enriched, { inventoryOnly: true }).every((e) => e.inventory.hasCurrentData)).toBe(true);
    expect(filterEstates(enriched, { search: 'does-not-exist-xyz' })).toEqual([]);
  });

  it('builds unit-normalized comparisons without turning stale/unpublished counts into zero', () => {
    const enriched = enrichCatalog(getEstateCatalog(), { asOfDate: '2026-12-26', areaUnit: 'acre' });
    const rows = buildComparisonRows(
      enriched,
      ['ind-ka-harohalli-revised', 'ind-mh-amravati-unpublished', 'ind-rj-bhiwadi-stale-broken'],
      'acre'
    );
    const haro = rows.find((r) => r.id === 'ind-ka-harohalli-revised');
    const amr = rows.find((r) => r.id === 'ind-mh-amravati-unpublished');
    const bhw = rows.find((r) => r.id === 'ind-rj-bhiwadi-stale-broken');

    expect(haro.plotRangeFormatted.isConverted).toBe(true);
    expect(haro.plotRangeOriginalUnit).toBe('sqft');
    expect(amr.displayInventoryCount).toBe('Not published');
    expect(bhw.displayInventoryCount).not.toBe('0');
  });

  it('handles jurisdiction-specific missing metadata gracefully', () => {
    const enriched = enrichEstate(
      {
        sourceRecord: {
          id: 'missing-test',
          name: 'Missing Meta Estate',
          jurisdiction: '',
          district: 'Test',
          sourceUrl: '',
          effectiveDate: '',
          publicationDate: '',
          lastVerifiedDate: '',
        },
      },
      { asOfDate: '2026-12-26' }
    );
    expect(enriched.validation.valid).toBe(false);
    expect(enriched.health.hasCriticalIssue).toBe(true);
  });
});
