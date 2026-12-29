import { describe, expect, it } from 'vitest';
import { EXPLORER_META, FACILITY_CATALOG, OFFICIAL_SOURCES } from './catalog.js';
import {
  auditSources,
  buildCatalogJsonExport,
  buildFacilitiesCsvExport,
  buildStructuredChecklistDraft,
  daysBetweenIsoDates,
  evaluateFeeVariance,
  extractFilterOptions,
  filterFacilities,
  formatDraftAsText,
  resolveAuthorityAndRoute,
  resolveEffectiveFreshness,
} from './engine.js';

describe('explorer engine', () => {
  it('computes day deltas and promotes old sources to stale automatically', () => {
    expect(daysBetweenIsoDates('2026-12-01', '2026-12-29')).toBe(28);
    expect(daysBetweenIsoDates('invalid', '2026-12-29')).toBeNull();

    const upPortal = OFFICIAL_SOURCES.find((s) => s.id === 'src_up_jansunwai');
    const freshness = resolveEffectiveFreshness(upPortal, EXPLORER_META.referenceDate);
    expect(freshness.status).toBe('stale');
    expect(freshness.badge).toBe('[STALE]');

    const gccPortal = OFFICIAL_SOURCES.find((s) => s.id === 'src_gcc_services');
    expect(resolveEffectiveFreshness(gccPortal, EXPLORER_META.referenceDate).status).toBe(
      'conflicting',
    );

    const lmcPortal = OFFICIAL_SOURCES.find((s) => s.id === 'src_lmc_services');
    expect(resolveEffectiveFreshness(lmcPortal, EXPLORER_META.referenceDate).status).toBe(
      'unavailable',
    );

    const futureDate = resolveEffectiveFreshness(
      { ...OFFICIAL_SOURCES[0], lastVerifiedDate: '2027-02-01' },
      EXPLORER_META.referenceDate,
    );
    expect(futureDate.badge).toBe('[CHECK DATE]');

    const missingUrl = resolveEffectiveFreshness(
      { ...OFFICIAL_SOURCES[0], sourceUrl: 'http://insecure.example' },
      EXPLORER_META.referenceDate,
    );
    expect(missingUrl.badge).toBe('[UNVERIFIED URL]');
  });

  it('audits all catalog source health statuses accurately', () => {
    const audit = auditSources(OFFICIAL_SOURCES, EXPLORER_META.referenceDate);
    expect(audit.counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(audit.counts.verified).toBeGreaterThan(0);
    expect(audit.counts.stale).toBeGreaterThanOrEqual(2);
    expect(audit.counts.conflicting).toBeGreaterThanOrEqual(1);
    expect(audit.counts.unavailable).toBeGreaterThanOrEqual(1);
    expect(audit.counts.incomplete).toBeGreaterThanOrEqual(1);
  });

  it('filters dynamically across state, district, authority, department, service, accessibility, and demo toggle', () => {
    const options = extractFilterOptions(FACILITY_CATALOG, 'all');
    expect(options.states).toContain('Delhi');
    expect(options.states).toContain('Karnataka');
    expect(options.states).toContain('Tamil Nadu');

    const officialOnly = filterFacilities(FACILITY_CATALOG, { includeDemoSamples: false });
    expect(officialOnly.every((f) => f.dataKind === 'official_reference')).toBe(true);

    const electricWithRamp = filterFacilities(FACILITY_CATALOG, {
      serviceType: 'electric_cremation',
      accessibilityFeature: 'wheelchairRamp',
      includeDemoSamples: true,
    });
    expect(electricWithRamp.length).toBe(1);
    expect(electricWithRamp[0].id).toBe('demo_ward_a_electric');

    const empty = filterFacilities(FACILITY_CATALOG, {
      state: 'Delhi',
      search: 'nonexistent-xyz-facility',
    });
    expect(empty).toEqual([]);
  });

  it('evaluates informational fee variances without making legal determinations', () => {
    expect(evaluateFeeVariance('', 300).status).toBe('insufficient_input');
    expect(evaluateFeeVariance(500, '').status).toBe('published_fee_unknown');
    expect(evaluateFeeVariance(-10, 300).status).toBe('invalid');

    const excess = evaluateFeeVariance(800, 300);
    expect(excess.status).toBe('exceeds_published');
    expect(excess.differenceInr).toBe(500);
    expect(excess.isLegalDetermination).toBe(false);

    expect(evaluateFeeVariance(300, 300).status).toBe('matches_published');
    expect(evaluateFeeVariance(0, 300).status).toBe('below_published');
  });

  it('routes authorities accurately including cantonment, waqf, PPP, rural, conflict, stale, and custom states', () => {
    const cantt = resolveAuthorityAndRoute({
      state: 'Maharashtra',
      district: 'Pune Cantonment',
      authorityTypeId: 'cantonment_board',
    });
    expect(cantt.primarySource.id).toBe('src_cantt');
    expect(cantt.warnings.some((w) => w.includes('Cantonment'))).toBe(true);

    const waqf = resolveAuthorityAndRoute({
      state: 'Telangana',
      district: 'Hyderabad',
      authorityTypeId: 'waqf_trust_community',
    });
    expect(waqf.primarySource.id).toBe('src_waqf');
    expect(waqf.warnings.some((w) => w.includes('Split responsibility'))).toBe(true);

    const ppp = resolveAuthorityAndRoute({
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      authorityTypeId: 'ppp_contracted',
    });
    expect(ppp.warnings.some((w) => w.includes('owning local body'))).toBe(true);

    const chennai = resolveAuthorityAndRoute({
      state: 'Tamil Nadu',
      district: 'Chennai',
      authorityTypeId: 'municipal_corporation',
    });
    expect(chennai.warnings.some((w) => w.includes('conflict'))).toBe(true);

    const customState = resolveAuthorityAndRoute({
      state: 'Kerala',
      district: 'Ernakulam',
      authorityTypeId: 'municipality',
    });
    expect(customState.primarySource.id).toBe('src_india_states');
    expect(customState.state).toBe('Kerala');
    expect(customState.submitsExternally).toBe(false);
  });

  it('builds redacted unsent checklist drafts and formula-safe CSV/JSON exports', () => {
    const draft = buildStructuredChecklistDraft({
      reportType: 'unofficial_charge',
      state: 'Delhi',
      district: 'South Zone',
      authorityTypeId: 'municipal_corporation',
      departmentId: 'public_health_sanitation',
      facilityName: 'Sector Gate Crematorium',
      incidentDate: '2026-12-20',
      amountDemandedInr: 1200,
      amountPublishedInr: 300,
      issueSummary: 'Overcharged without receipt. Contact 9876543210, Slip no: SLIP-556677.',
      optionalReferenceId: 'RCPT-2026-9912',
      checkedChecklistIds: ['uc_compare_chart', 'uc_receipt_requested'],
    });
    expect(draft.status).toBe('unsent_local_draft');
    expect(draft.submitsExternally).toBe(false);
    expect(draft.wasRedacted).toBe(true);
    expect(draft.maskedReference).toBe('••••12');
    expect(draft.issueSummary).not.toContain('9876543210');
    expect(draft.issueSummary).not.toContain('SLIP-556677');
    expect(draft.completedCount).toBe(2);

    const text = formatDraftAsText(draft);
    expect(text).toContain('UNSENT LOCAL DRAFT');
    expect(text).toContain('••••12');
    expect(text).not.toContain('9876543210');

    const enriched = filterFacilities(FACILITY_CATALOG, { includeDemoSamples: true });
    const csv = buildFacilitiesCsvExport([
      { ...enriched[0], name: '=MALICIOUS_FORMULA' },
    ]);
    expect(csv).toContain('"\'=MALICIOUS_FORMULA"');

    const json = JSON.parse(buildCatalogJsonExport(enriched));
    expect(json.liveStatusAvailable).toBe(false);
    expect(json.submitsExternally).toBe(false);
    expect(json.recordCount).toBe(enriched.length);
  });
});
