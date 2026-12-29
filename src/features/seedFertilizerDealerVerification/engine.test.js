import { describe, expect, it } from 'vitest';
import {
  classifySourceFreshness,
  evaluateDealerSelfCheck,
  evaluateEvidenceReadiness,
  evaluatePackageChecks,
  evaluateStockDisclosure,
  filterDealers,
  filterSources,
  formatDraftMarkdown,
  formatSourcesCsv,
  resolveEscalationRoute,
  summarizeSourceHealth,
} from './engine.js';
import {
  DEALER_AUTH_CHECK_ITEMS,
  OFFICIAL_SOURCES,
  SAMPLE_DEALER_FIXTURES,
} from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';

describe('source freshness & unavailable/stale handling (#6449)', () => {
  it('classifies fresh, review_due_soon, stale, unavailable, archived, future-skew, and missing provenance', () => {
    const base = {
      title: 'Test Source',
      authority: 'Test Authority',
      jurisdiction: 'National',
      url: 'https://seedtrace.gov.in/',
      layer: 'official_public',
      reviewCadenceDays: 100,
      reachabilityStatus: 'reachable',
    };

    expect(classifySourceFreshness({ ...base, lastVerifiedDate: '2026-12-20' }, '2026-12-29').state).toBe('fresh');
    expect(classifySourceFreshness({ ...base, lastVerifiedDate: '2026-10-15' }, '2026-12-29').state).toBe('review_due_soon');
    expect(classifySourceFreshness({ ...base, lastVerifiedDate: '2026-09-01' }, '2026-12-29').state).toBe('stale');
    expect(classifySourceFreshness({ ...base, lastVerifiedDate: '2027-01-10' }, '2026-12-29').state).toBe('review_due_soon');
    expect(classifySourceFreshness({ ...base, layer: 'archived_official', lastVerifiedDate: '2025-11-15' }, '2026-12-29').state).toBe('archived');
    expect(classifySourceFreshness({ ...base, url: null, reachabilityStatus: 'unavailable', lastVerifiedDate: '2026-04-10' }, '2026-12-29').state).toBe('unavailable');
    expect(classifySourceFreshness({ title: 'Incomplete' }, '2026-12-29').state).toBe('missing_provenance');
  });

  it('summarizes live catalog health with stale, due-soon, archived, and unavailable states surfaced', () => {
    const health = summarizeSourceHealth(OFFICIAL_SOURCES, DEFAULT_REFERENCE_DATE);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.fresh).toBeGreaterThan(15);
    expect(health.review_due_soon).toBeGreaterThanOrEqual(1);
    expect(health.stale).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.archived).toBeGreaterThanOrEqual(1);
    expect(health.needsAttention).toBe(
      health.review_due_soon + health.stale + health.unavailable + health.missing_provenance,
    );
  });

  it('filters portals by state, input type, freshness, and query including empty results', () => {
    const bihar = filterSources(OFFICIAL_SOURCES, { stateCode: 'BR' }, DEFAULT_REFERENCE_DATE);
    expect(bihar.some((s) => s.id === 'br-dbt-licence')).toBe(true);
    expect(bihar.some((s) => s.id === 'sathi-seedtrace')).toBe(true);
    expect(bihar.some((s) => s.id === 'mh-agri')).toBe(false);

    const unavailable = filterSources(OFFICIAL_SOURCES, { freshness: 'unavailable' }, DEFAULT_REFERENCE_DATE);
    expect(unavailable.some((s) => s.id === 'seednet-legacy')).toBe(true);

    const empty = filterSources(OFFICIAL_SOURCES, { query: 'zzz-no-such-portal-zzz' }, DEFAULT_REFERENCE_DATE);
    expect(empty).toHaveLength(0);
  });
});

describe('dealer stock disclosure, authorization self-check, package & evidence evaluators (#6449)', () => {
  it('flags missing, stale, and future-dated stock boards and missing e-POS', () => {
    const current = evaluateStockDisclosure(SAMPLE_DEALER_FIXTURES[0], DEFAULT_REFERENCE_DATE);
    expect(current.status).toBe('current_sample');

    const missing = evaluateStockDisclosure(SAMPLE_DEALER_FIXTURES[1], DEFAULT_REFERENCE_DATE);
    expect(missing.status).toBe('non_compliant_signal');
    expect(missing.issues.length).toBeGreaterThanOrEqual(2);

    const stale = evaluateStockDisclosure(SAMPLE_DEALER_FIXTURES[5], DEFAULT_REFERENCE_DATE);
    expect(stale.status).toBe('stale_board');
    expect(stale.issues[0]).toContain('7 days old');

    const future = evaluateStockDisclosure(
      { stockBoardDisplayed: true, stockBoardDate: '2027-01-05', priceListDisplayed: true, inputType: 'seeds' },
      DEFAULT_REFERENCE_DATE,
    );
    expect(future.status).toBe('stale_board');
    expect(future.issues[0]).toContain('ahead');
  });

  it('filters synthetic sample dealers across state, input type, status, and empty search', () => {
    expect(filterDealers(SAMPLE_DEALER_FIXTURES, { stateCode: 'MH' }).length).toBe(1);
    expect(filterDealers(SAMPLE_DEALER_FIXTURES, { inputType: 'seeds' }).every((d) => d.inputType !== 'fertilizers')).toBe(true);
    expect(filterDealers(SAMPLE_DEALER_FIXTURES, { licenseStatus: 'suspended_sample' }).length).toBe(1);
    expect(filterDealers(SAMPLE_DEALER_FIXTURES, { query: 'no-match-term' })).toHaveLength(0);
  });

  it('evaluates dealer self-check without claiming legal verification', () => {
    const allYes = Object.fromEntries(DEALER_AUTH_CHECK_ITEMS.map((item) => [item.id, 'yes']));
    const complete = evaluateDealerSelfCheck(allYes, DEALER_AUTH_CHECK_ITEMS, 'both');
    expect(complete.status).toBe('LOOKS_COMPLETE_FOR_CHECK');
    expect(complete.disclaimer).toContain('does NOT verify');

    const flagged = evaluateDealerSelfCheck({ licence_displayed: 'no' }, DEALER_AUTH_CHECK_ITEMS, 'both');
    expect(flagged.status).toBe('RED_FLAGS_NOTED');
    expect(flagged.criticalFlags.length).toBeGreaterThanOrEqual(1);

    const unsure = evaluateDealerSelfCheck({ ...allYes, premises_matches: 'unsure' }, DEALER_AUTH_CHECK_ITEMS, 'seeds');
    expect(unsure.status).toBe('NEEDS_OFFICIAL_LOOKUP');
  });

  it('evaluates package & invoice checks distinctly for seeds, fertilizers, and both', () => {
    const fertEmpty = evaluatePackageChecks('fertilizers', []);
    expect(fertEmpty.total).toBe(6);
    expect(fertEmpty.percent).toBe(0);
    expect(fertEmpty.missingCritical.length).toBe(5);

    const seedsDone = evaluatePackageChecks('seeds', [
      'seed_label_sec6',
      'seed_validity_date',
      'seed_seal_weight',
      'seed_cash_memo',
    ]);
    expect(seedsDone.missingCritical).toHaveLength(0);
    expect(seedsDone.summary).toContain('critical');

    expect(evaluatePackageChecks('both', []).total).toBe(12);
  });

  it('warns against self-sampling when intact packaging is missing for suspected adulteration', () => {
    const missingBag = evaluateEvidenceReadiness('suspected_adulteration', ['invoice_or_memo']);
    expect(missingBag.warning).toContain('Do NOT open, mix, alter');
    expect(missingBag.missingCritical.some((item) => item.id === 'intact_packaging')).toBe(true);

    const receiptReady = evaluateEvidenceReadiness('denial_of_receipt', ['incident_log']);
    expect(receiptReady.missingCritical).toHaveLength(0);
  });
});

describe('multi-state escalation routing & exports (#6449)', () => {
  it('routes to state-specific official portals and falls back cleanly for unlisted states', () => {
    const tsRoute = resolveEscalationRoute({
      stateCode: 'TS',
      complaintCategory: 'denial_of_receipt',
      inputType: 'fertilizers',
    });
    expect(tsRoute.isStateSpecific).toBe(true);
    expect(tsRoute.statePortals.some((p) => p.id === 'ts-agriolms')).toBe(true);
    expect(tsRoute.steps).toHaveLength(5);
    expect(tsRoute.steps[1].authority).toContain('Fertiliser Inspector');

    const fallbackRoute = resolveEscalationRoute({
      stateCode: 'ZZ',
      complaintCategory: 'crop_loss_compensation',
      inputType: 'seeds',
    });
    expect(fallbackRoute.isStateSpecific).toBe(false);
    expect(fallbackRoute.steps[1].authority).toContain('Seed Inspector');
    expect(fallbackRoute.steps[4].url).toBe('https://e-jagriti.gov.in/');
  });

  it('generates clearly marked non-submitted Markdown dossiers and formula-safe CSV exports', () => {
    const md = formatDraftMarkdown(
      {
        stateCode: 'BR',
        district: 'Sample District',
        inputType: 'fertilizers',
        categoryId: 'suspected_adulteration',
        productName: 'DAP 18-46-0',
        licenceRefMasked: '*********0001',
        batchOrLotMasked: '*******4321',
        listedPrice: 1350,
        chargedPrice: 1550,
        summary: 'Clumped granules inside re-stitched bag.',
        redactionApplied: false,
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(md).toContain('NOT SUBMITTED');
    expect(md).toContain('not** been sent');
    expect(md).toContain('INR 1350 | Charged: INR 1550');
    expect(md).toContain('https://dbtagriculture.bihar.gov.in/Licence/');

    const csv = formatSourcesCsv(
      [
        {
          id: 'evil-formula',
          title: '=SUM(1,2)',
          authority: 'Test',
          jurisdiction: 'National',
          department: 'Dept',
          inputTypes: ['seeds'],
          url: null,
          legacyHostLabel: 'legacy.example',
          layer: 'archived_official',
          lastVerifiedDate: '2026-01-01',
          reviewCadenceDays: 90,
          reachabilityStatus: 'unavailable',
          verificationNote: '+note',
        },
      ],
      DEFAULT_REFERENCE_DATE,
    );
    expect(csv).toContain('"\'=SUM(1,2)"');
    expect(csv).toContain('"\'+note"');
    expect(csv).toContain('"unavailable"');
  });
});
