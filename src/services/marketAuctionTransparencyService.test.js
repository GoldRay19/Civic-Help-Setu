import { describe, expect, it } from 'vitest';
import {
  MARKET_AUCTION_SOURCES,
  MARKET_TRANSPARENCY_DISCLOSURES,
  STATE_MARKET_RECORDS,
} from '../data/marketAuctionTransparencyData.js';
import {
  assessMarketSourceFreshness,
  buildMarketPreparationSummary,
  getMarketJurisdictionStatus,
  mergeMarketSources,
  searchMarketTransparencyRecords,
  validateMarketDisclosure,
  validateMarketObservation,
  validateMarketSource,
} from './marketAuctionTransparencyService.js';

const asOf = new Date('2026-12-25T12:00:00.000Z');

describe('market auction transparency source and workflow rules', () => {
  it('validates primary source metadata and disclosure provenance', () => {
    expect(MARKET_AUCTION_SOURCES.flatMap(validateMarketSource)).toEqual([]);
    expect(MARKET_TRANSPARENCY_DISCLOSURES.flatMap((record) => validateMarketDisclosure(record))).toEqual([]);
    expect(validateMarketSource({ id: 'bad source', canonicalUrl: 'http://example.test' })).toEqual(expect.arrayContaining([
      'Source ID must be a stable lowercase slug.',
      'Source title is required.',
      'Canonical URL must use HTTPS.',
    ]));
    expect(validateMarketSource({ id: 7, title: {}, issuingAuthority: null, jurisdiction: [], canonicalUrl: 'https://example.test' })).toContain('Source title is required.');
    expect(validateMarketDisclosure({ id: 'missing-source', topic: 'market-fees', status: 'verified-published' })).toContain('Disclosure must reference an included source.');
  });

  it('marks current, stale, missing and future verification dates separately', () => {
    const source = MARKET_AUCTION_SOURCES[0];
    expect(assessMarketSourceFreshness(source, asOf).state).toBe('current-review');
    expect(assessMarketSourceFreshness({ ...source, lastVerifiedAt: '2026-06-28' }, asOf).state).toBe('current-review');
    expect(assessMarketSourceFreshness({ ...source, lastVerifiedAt: '2026-06-27' }, asOf).state).toBe('stale');
    expect(assessMarketSourceFreshness({ ...source, lastVerifiedAt: '2025-01-01' }, asOf)).toMatchObject({ state: 'stale', needsReview: true });
    expect(assessMarketSourceFreshness({ ...source, lastVerifiedAt: null }, asOf)).toMatchObject({ state: 'unknown', needsReview: true });
    expect(assessMarketSourceFreshness({ ...source, lastVerifiedAt: '2027-01-01' }, asOf)).toMatchObject({ state: 'future-dated', needsReview: true });
  });

  it('merges source revisions idempotently by stable ID and keeps the newest version', () => {
    const source = MARKET_AUCTION_SOURCES[0];
    const newer = { ...source, version: source.version + 1, title: 'Revised portal title' };
    expect(mergeMarketSources([source], [source])).toHaveLength(1);
    expect(mergeMarketSources([source], [newer])[0].title).toBe('Revised portal title');
  });

  it('filters deterministically and keeps national context separate from state coverage', () => {
    const filtered = searchMarketTransparencyRecords({ topic: 'trader-licensing', jurisdiction: 'Karnataka' });
    expect(filtered.map(({ id }) => id)).toEqual(['enam-registration-fee-scope', 'enam-trader-licence-document']);
    expect(searchMarketTransparencyRecords({ query: 'no matching notice' })).toEqual([]);
    expect(STATE_MARKET_RECORDS).toEqual([]);
    expect(getMarketJurisdictionStatus('Karnataka')).toMatchObject({ state: 'unknown', records: [] });
    expect(getMarketJurisdictionStatus('Karnataka').explanation).toContain('This does not mean no rules or notices exist.');
    const fixture = [
      { id: 'ka-fixture', jurisdiction: 'Karnataka' },
      { id: 'tn-fixture', jurisdiction: 'Tamil Nadu' },
    ];
    expect(getMarketJurisdictionStatus('Karnataka', fixture)).toMatchObject({ state: 'available', records: [{ id: 'ka-fixture' }] });
    expect(getMarketJurisdictionStatus('Tamil Nadu', fixture)).toMatchObject({ state: 'available', records: [{ id: 'tn-fixture' }] });
    expect(getMarketJurisdictionStatus('Atlantis').state).toBe('unsupported');
  });

  it('validates user notes and dates without persisting or requiring personal records', () => {
    const base = { jurisdiction: 'Karnataka', topic: 'auction-process', observedAt: '2026-12-20', notes: 'Published notice lists the auction date.' };
    expect(validateMarketObservation(base, asOf).valid).toBe(true);
    expect(validateMarketObservation({ ...base, observedAt: '2026-02-30' }, asOf).valid).toBe(false);
    expect(validateMarketObservation({ ...base, observedAt: '2027-01-02' }, asOf).valid).toBe(false);
    expect(validateMarketObservation({ ...base, jurisdiction: 'Atlantis' }, asOf).valid).toBe(false);
    expect(validateMarketObservation({ ...base, notes: 'Call me at 9876543210' }, asOf).sensitiveContentDetected).toBe(true);
  });

  it('builds an editable, source-dated summary without making a filing or legal finding', () => {
    const result = buildMarketPreparationSummary({
      jurisdiction: 'Karnataka',
      topic: 'market-fees',
      observedAt: '2026-12-20',
      notes: 'A published fee schedule needs clarification.',
      checklist: [{ label: 'Find the dated schedule', checked: true }],
    });
    expect(result.ok).toBe(true);
    expect(result.text).toContain('not been filed, verified, or sent');
    expect(result.text).toContain('last verified: 2026-12-25');
    expect(result.text).toContain('https://enam.gov.in/stakeholders-Involved/traders');
    expect(result.text).toContain('No violation, eligibility decision, price guarantee, or legal outcome is asserted.');
    expect(buildMarketPreparationSummary({ jurisdiction: 'Karnataka', topic: 'market-fees', notes: 'PAN ABCDE1234F' }).ok).toBe(false);
  });
});
