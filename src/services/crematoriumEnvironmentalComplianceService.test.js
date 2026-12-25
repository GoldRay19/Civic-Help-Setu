import { describe, expect, it } from 'vitest';
import {
  CREMATORIUM_ENVIRONMENTAL_SOURCES,
  FACILITY_ENVIRONMENTAL_RECORDS,
} from '../data/crematoriumEnvironmentalComplianceData';
import {
  assessEnvironmentalSourceFreshness,
  buildConcernPreparationSummary,
  containsSensitivePreparationSummaryText,
  filterEnvironmentalSources,
  getConcernRouting,
  mergeEnvironmentalSources,
  redactPreparationSummaryText,
  validateConcernDraft,
  validateEnvironmentalSource,
} from './crematoriumEnvironmentalComplianceService';

const AS_OF = new Date('2026-12-25T12:00:00Z');

describe('crematorium environmental compliance information', () => {
  it('keeps source records provenance-complete and distinguishes historical proposals from current rules', () => {
    expect(CREMATORIUM_ENVIRONMENTAL_SOURCES.every((record) => validateEnvironmentalSource(record).length === 0)).toBe(true);
    const proposal = CREMATORIUM_ENVIRONMENTAL_SOURCES.find((record) => record.id === 'cpcb-green-crematorium-proposal-2015-16');
    expect(proposal.bindingStatus).toBe('non_binding_historical_proposal');
    expect(proposal.effectiveDate).toBeNull();
    expect(FACILITY_ENVIRONMENTAL_RECORDS).toEqual([]);
    const source = CREMATORIUM_ENVIRONMENTAL_SOURCES[0];
    expect(validateEnvironmentalSource({ ...source, publicationDate: '2026-02-31' })).not.toEqual([]);
    expect(validateEnvironmentalSource({ ...source, lastVerifiedAt: '2026-02-31' })).not.toEqual([]);
    expect(validateEnvironmentalSource({ ...source, publicationDate: '2015-2017' })).not.toEqual([]);
  });

  it('classifies current, stale, unknown, and future-verified sources', () => {
    expect(assessEnvironmentalSourceFreshness({ lastVerifiedAt: '2026-12-25' }, AS_OF).state).toBe('current');
    expect(assessEnvironmentalSourceFreshness({ lastVerifiedAt: '2025-12-24' }, AS_OF)).toMatchObject({ state: 'stale', needsReview: true });
    expect(assessEnvironmentalSourceFreshness({}, AS_OF).state).toBe('unknown');
    expect(assessEnvironmentalSourceFreshness({ lastVerifiedAt: '2026-12-26' }, AS_OF).state).toBe('future-dated');
  });

  it('filters sources by authority, subject, and type without changing the original list', () => {
    expect(filterEnvironmentalSources(CREMATORIUM_ENVIRONMENTAL_SOURCES, 'CPCB')).toHaveLength(3);
    expect(filterEnvironmentalSources(CREMATORIUM_ENVIRONMENTAL_SOURCES, 'historical_technical_proposal')).toHaveLength(1);
    expect(filterEnvironmentalSources(CREMATORIUM_ENVIRONMENTAL_SOURCES, 'no-match')).toEqual([]);
    expect(CREMATORIUM_ENVIRONMENTAL_SOURCES).toHaveLength(4);
  });

  it('deduplicates stable source IDs and retains the latest version idempotently', () => {
    const base = CREMATORIUM_ENVIRONMENTAL_SOURCES[0];
    const newer = { ...base, version: 2, title: 'Updated directory title' };
    const merged = mergeEnvironmentalSources([base], [newer, newer]);
    expect(merged.filter((record) => record.id === base.id)).toHaveLength(1);
    expect(merged.find((record) => record.id === base.id).title).toBe('Updated directory title');
    expect(mergeEnvironmentalSources(merged, [newer])).toEqual(merged);
    expect(mergeEnvironmentalSources([base], [{ ...base, title: 'Same-version incoming copy' }])[0].title).toBe(base.title);
  });

  it('validates jurisdiction, category, dates, and bounded draft text', () => {
    const good = validateConcernDraft({ jurisdiction: 'Delhi', category: 'smoke', observedAt: '2026-12-24', notes: 'Visible smoke near public facility.' }, AS_OF);
    expect(good.valid).toBe(true);
    expect(validateConcernDraft({ jurisdiction: 'Unknown', category: 'smoke' }, AS_OF).valid).toBe(false);
    expect(validateConcernDraft({ jurisdiction: 'Delhi', category: 'unknown' }, AS_OF).valid).toBe(false);
    expect(validateConcernDraft({ jurisdiction: 'Delhi', category: 'smoke', observedAt: '2026-02-31' }, AS_OF).valid).toBe(false);
    expect(validateConcernDraft({ jurisdiction: 'Delhi', category: 'smoke', observedAt: '2026-12-26' }, AS_OF).valid).toBe(false);
    expect(validateConcernDraft({ jurisdiction: 'Delhi', category: 'smoke', notes: 'x'.repeat(1001) }, AS_OF).valid).toBe(false);
  });

  it('routes possible pollution concerns to official directory discovery without deciding jurisdiction', () => {
    const routing = getConcernRouting('smoke');
    expect(routing.status).toBe('confirm-with-authority');
    expect(routing.steps[0].sourceId).toBe('cpcb-spcb-pcc-directory');
    expect(routing.notice).toMatch(/does not decide/i);
    expect(getConcernRouting('maintenance').steps.some((step) => step.sourceId)).toBe(false);
  });

  it('builds an editable, not-submitted summary and redacts common sensitive patterns', () => {
    const result = buildConcernPreparationSummary({
      jurisdiction: 'Delhi',
      category: 'smoke',
      observedAt: '2026-12-24',
      facilityLabel: 'Public site reference',
      notes: 'Observed smoke. Call 9876543210 for details.',
      evidence: ['dated-observation'],
    });
    expect(result.ok).toBe(true);
    expect(result.sensitiveContentDetected).toBe(true);
    expect(result.text).toContain('has not been submitted');
    expect(result.text).toContain('[REDACTED-PHONE]');
    expect(result.text).toContain('Dated observation notes');
    expect(result.text).toContain('published: 2026-09-29');
    expect(result.text).toContain('last checked: 2026-12-25');
    expect(result.text).toContain('https://cpcb.gov.in/spcbs-pccs');
    expect(result.text).not.toContain('9876543210');
    expect(containsSensitivePreparationSummaryText('Phone 9876543210')).toBe(true);
    expect(redactPreparationSummaryText('Phone 9876543210')).toBe('Phone [REDACTED-PHONE]');
    expect(buildConcernPreparationSummary({}).ok).toBe(false);
  });
});
