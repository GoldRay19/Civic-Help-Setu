import { describe, expect, it } from 'vitest';
import {
  AGRI_PROCUREMENT_SCHEMA_VERSION,
  AGRI_PROCUREMENT_SOURCES,
} from '../data/agriculturalProcurementDisputeData.js';
import {
  assessProcurementSourceFreshness,
  buildProcurementDisputeSummary,
  mergeProcurementSources,
  routeProcurementDispute,
  searchProcurementSources,
  transitionProcurementWorkflow,
  validateProcurementDraft,
  validateProcurementSource,
} from './agriculturalProcurementDisputeService.js';

const asOf = new Date('2026-12-25T12:00:00.000Z');
const validDraft = {
  state: 'Karnataka', channel: 'regulated-market', type: 'weighment', observedAt: '2026-12-20',
  notes: 'Slip records a quantity for review.', evidenceIds: ['weighment-record'], events: [],
  workflowState: 'draft', fciCmrRiceMiller: false,
  recordDetails: { quantityOnRecord: '120.5', quantityObserved: '119.8', qualityReason: '', deductionLabel: '', amountShown: '4200', amountReceived: '4000', expectedPaymentDate: '', paymentDate: '2026-12-21' },
};

describe('agricultural procurement dispute workflow (#4341)', () => {
  it('validates source authority, provenance, URLs, dates, and history', () => {
    expect(AGRI_PROCUREMENT_SOURCES.flatMap(validateProcurementSource)).toEqual([]);
    const invalid = validateProcurementSource({ id: 'bad id', canonicalUrl: 'http://example.org', version: 0 });
    expect(invalid).toEqual(expect.arrayContaining(['Source ID must be a stable lowercase slug.', 'Source URL must use HTTPS.']));
    expect(validateProcurementSource({ schemaVersion: AGRI_PROCUREMENT_SCHEMA_VERSION, id: 'missing-history' })).toContain('Dated source change history is required.');
  });

  it('distinguishes current, stale, missing, and future source checks', () => {
    const source = AGRI_PROCUREMENT_SOURCES[0];
    expect(assessProcurementSourceFreshness(source, asOf).state).toBe('current-review');
    expect(assessProcurementSourceFreshness({ ...source, lastVerifiedAt: '2026-06-28' }, asOf).state).toBe('current-review');
    expect(assessProcurementSourceFreshness({ ...source, lastVerifiedAt: '2026-06-27' }, asOf).state).toBe('stale');
    expect(assessProcurementSourceFreshness({ ...source, lastVerifiedAt: null }, asOf).state).toBe('unknown');
    expect(assessProcurementSourceFreshness({ ...source, lastVerifiedAt: '2027-01-01' }, asOf).state).toBe('future-dated');
  });

  it('merges source revisions idempotently and filters in deterministic order', () => {
    const source = AGRI_PROCUREMENT_SOURCES[0];
    const revised = { ...source, version: 2, title: 'Revised e-NAM source title' };
    expect(mergeProcurementSources([source], [source])).toHaveLength(1);
    expect(mergeProcurementSources([source], [revised])[0].title).toBe('Revised e-NAM source title');
    const results = searchProcurementSources({ channel: 'public-procurement' });
    expect(results.map(({ id }) => id)).toEqual(['cpgrams-public-grievance', 'fci-cmr-rice-miller-notice']);
    expect(searchProcurementSources({ query: 'not present' })).toEqual([]);
  });

  it('routes by transaction without pretending a state route is verified', () => {
    const market = routeProcurementDispute({ channel: 'regulated-market', state: 'Maharashtra' });
    expect(market.jurisdictionState).toBe('unknown-local-route');
    expect(market.sourceIds).toContain('enam-market-integration-faq');
    const publicWithoutCmr = routeProcurementDispute({ channel: 'public-procurement', state: 'Punjab' });
    expect(publicWithoutCmr.sourceIds).toEqual(['cpgrams-public-grievance']);
    const publicCmr = routeProcurementDispute({ channel: 'public-procurement', state: 'Punjab', fciCmrRiceMiller: true });
    expect(publicCmr.sourceIds).toContain('fci-cmr-rice-miller-notice');
    const privateRoute = routeProcurementDispute({ channel: 'private-buyer', state: 'Gujarat' });
    expect(privateRoute.sourceIds).toEqual([]);
    expect(routeProcurementDispute({ channel: 'unknown', state: 'Atlantis' }).jurisdictionState).toBe('unsupported-or-missing');
  });

  it('validates local dates, numeric fields, evidence, and sensitive notes', () => {
    expect(validateProcurementDraft(validDraft).valid).toBe(true);
    expect(validateProcurementDraft({ ...validDraft, state: 'Atlantis' }).valid).toBe(false);
    expect(validateProcurementDraft({ ...validDraft, observedAt: '2026-02-30' }).valid).toBe(false);
    expect(validateProcurementDraft({ ...validDraft, recordDetails: { ...validDraft.recordDetails, amountShown: '-5' } }).valid).toBe(false);
    expect(validateProcurementDraft({ ...validDraft, evidenceIds: ['unknown-doc'] }).valid).toBe(false);
    expect(validateProcurementDraft({ ...validDraft, notes: 'Call me at 9876543210' }).sensitiveContentDetected).toBe(true);
    expect(validateProcurementDraft({ ...validDraft, events: [{ date: 'bad-date', type: 'Other user note', note: '' }] }).valid).toBe(false);
  });

  it('enforces manual workflow transitions and labels user actions as unverified', () => {
    expect(transitionProcurementWorkflow('draft', 'prepare')).toEqual({ ok: true, state: 'prepared' });
    expect(transitionProcurementWorkflow('prepared', 'markContacted').state).toBe('user-marked-contacted');
    expect(transitionProcurementWorkflow('user-marked-contacted', 'logResponse').state).toBe('response-recorded');
    expect(transitionProcurementWorkflow('response-recorded', 'close').state).toBe('closed-by-user');
    expect(transitionProcurementWorkflow('draft', 'close').ok).toBe(false);
  });

  it('builds a source-linked and editable summary without asserting entitlement or filing', () => {
    const result = buildProcurementDisputeSummary({ ...validDraft, workflowState: 'prepared' });
    expect(result.ok).toBe(true);
    expect(result.text).toContain('Karnataka');
    expect(result.text).toContain('User-entered chronology');
    expect(result.text).toContain('https://enam.gov.in/stakeholders-Involved/traders');
    expect(result.text).toContain('No fee, quality standard, payment deadline, deduction legality, entitlement, or dispute outcome is determined here.');
    expect(result.text).toContain('has not been filed, verified, or sent');
    expect(buildProcurementDisputeSummary({ ...validDraft, notes: 'Account number 123456789012' }).ok).toBe(false);
  });
});
