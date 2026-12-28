import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyCorrectionEvent,
  buildAuthorityQuestions,
  CATALOGUE_VERSION,
  CLAUSE_CATALOGUE,
  classifyComparison,
  COMPARISON_DIMENSIONS,
  createCorrectionEvent,
  createRuleRecord,
  exportCatalogue,
  getNoFraudNotice,
  getSilenceNotice,
  getSourceFreshness,
  importCatalogue,
  isCurrentRule,
  makeComparisonRecord,
  readWorkspace,
  summarizeCatalogue,
  validateComparison,
  validatePrivacySafeNote,
  validateRuleDraft,
  writeWorkspace,
} from './educationBenefitConflictService';

const reviewedRule = (overrides = {}) => ({
  id: 'rule-001',
  title: 'Example non-stacking clause',
  schemeA: 'State Merit Scholarship',
  schemeB: 'National Learning Grant',
  type: 'combination-prohibited',
  scope: 'same-academic-year',
  clauseText: 'A beneficiary shall not receive both benefits for the same tuition expense during the same academic year.',
  interpretation: 'Only the same tuition expense and period are covered by the quoted clause.',
  sourceTitle: 'Current official scheme guideline',
  sourceUrl: 'https://example.gov.in/guidelines/current.pdf',
  jurisdiction: 'Example State',
  effectiveFrom: '2026-04-01',
  effectiveTo: '2027-03-31',
  pageOrClause: 'Clause 8.2, page 14',
  verifiedBy: 'Policy review team',
  verifiedAt: '2026-10-01',
  confidence: 'reviewed',
  notes: '',
  catalogueVersion: CATALOGUE_VERSION,
  lineage: [{ event: 'created', actor: 'Policy review team', at: '2026-10-01T00:00:00.000Z' }],
  ...overrides,
});

const validRuleInput = (overrides = {}) => ({
  title: 'Reviewed tuition overlap clause',
  schemeA: 'State Merit Scholarship',
  schemeB: 'National Learning Grant',
  type: 'combination-prohibited',
  scope: 'same-academic-year',
  clauseText: 'The two benefits cannot both reimburse the same tuition expense.',
  interpretation: 'The restriction is limited to the same tuition expense.',
  sourceTitle: 'Current official scheme guideline',
  sourceUrl: 'https://example.gov.in/guidelines/current.pdf',
  jurisdiction: 'Example State',
  effectiveFrom: '2026-04-01',
  effectiveTo: '2027-03-31',
  pageOrClause: 'Clause 8.2, page 14',
  verifiedBy: 'Policy review team',
  verifiedAt: '2026-10-01',
  confidence: 'reviewed',
  notes: '',
  ...overrides,
});

const comparisonInput = (overrides = {}) => ({
  schemeA: 'State Merit Scholarship',
  schemeB: 'National Learning Grant',
  dimensions: ['same-student', 'same-academic-year', 'same-expense-head'],
  ...overrides,
});

describe('rule draft validation and record creation', () => {
  it('accepts a complete human-reviewed clause with a source and effective dates', () => {
    expect(validateRuleDraft(validRuleInput()).ok).toBe(true);
    const result = createRuleRecord(validRuleInput(), () => 'stable-id');
    expect(result.ok).toBe(true);
    expect(result.record.id).toBe('stable-id');
    expect(result.record.clauseText).toContain('same tuition expense');
    expect(result.record.catalogueVersion).toBe(CATALOGUE_VERSION);
  });

  it('requires two distinct exact scheme names', () => {
    const result = validateRuleDraft(validRuleInput({ schemeB: ' state merit scholarship ' }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('two different scheme names');
  });

  it('requires an official source URL and human reviewer for reviewed rules', () => {
    const result = validateRuleDraft(validRuleInput({ sourceUrl: '', verifiedBy: '', verifiedAt: '' }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('official source URL');
    expect(result.errors.join(' ')).toContain('human reviewer');
    expect(result.errors.join(' ')).toContain('verification date');
  });

  it('allows a draft record to be saved without falsely marking it reviewed', () => {
    const result = createRuleRecord(validRuleInput({
      confidence: 'draft',
      sourceUrl: '',
      verifiedBy: '',
      verifiedAt: '',
    }), () => 'draft-1');
    expect(result.ok).toBe(true);
    expect(result.record.confidence).toBe('draft');
    expect(isCurrentRule(result.record)).toBe(false);
  });

  it('rejects invalid classifications, missing clause text and malformed URLs', () => {
    const result = validateRuleDraft(validRuleInput({
      type: 'guess',
      clauseText: '',
      sourceUrl: 'javascript:alert(1)',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('classification');
    expect(result.errors.join(' ')).toContain('clause');
    expect(result.errors.join(' ')).toContain('official source URL');
  });

  it('rejects reversed effective dates and overlong source quotations', () => {
    expect(validateRuleDraft(validRuleInput({
      effectiveFrom: '2027-04-01',
      effectiveTo: '2026-04-01',
    })).ok).toBe(false);
    expect(validateRuleDraft(validRuleInput({ clauseText: 'x'.repeat(4001) })).ok).toBe(false);
  });
});

describe('comparison engine: no silence-based inference', () => {
  it('classifies an explicit current prohibition as a potential conflict', () => {
    const result = classifyComparison([reviewedRule()], comparisonInput(), '2026-12-28');
    expect(result.status).toBe('conflict');
    expect(result.currentRules).toHaveLength(1);
    expect(result.explanation).toContain('not a finding of fraud');
  });

  it('does not infer permission when no matching rule exists', () => {
    const result = classifyComparison([], comparisonInput(), '2026-12-28');
    expect(result.status).toBe('not-addressed');
    expect(result.label).toContain('No rule found');
    expect(result.explanation).toContain('does not mean the combination is permitted');
  });

  it('recognises an explicit permission without converting it into universal eligibility', () => {
    const rule = reviewedRule({ type: 'combination-permitted' });
    const result = classifyComparison([rule], comparisonInput(), '2026-12-28');
    expect(result.status).toBe('compatible');
    expect(result.limitations.join(' ')).toContain('human reviewer');
  });

  it('keeps unclear official wording distinct from an explicit prohibition', () => {
    const result = classifyComparison([reviewedRule({ type: 'unclear' })], comparisonInput(), '2026-12-28');
    expect(result.status).toBe('unclear');
  });

  it('gives conditional clauses their own outcome', () => {
    const result = classifyComparison([reviewedRule({ type: 'conditional' })], comparisonInput(), '2026-12-28');
    expect(result.status).toBe('conditional');
  });

  it('does not let a draft clause change the outcome', () => {
    const result = classifyComparison([reviewedRule({ confidence: 'draft' })], comparisonInput(), '2026-12-28');
    expect(result.status).toBe('unclear');
    expect(result.currentRules).toHaveLength(0);
    expect(result.pendingRules).toHaveLength(1);
  });

  it('does not let a superseded clause affect the comparison', () => {
    const result = classifyComparison([reviewedRule({ confidence: 'superseded' })], comparisonInput(), '2026-12-28');
    expect(result.status).toBe('not-addressed');
  });

  it('ignores a clause outside its effective date window', () => {
    const result = classifyComparison([reviewedRule({ effectiveTo: '2026-03-31' })], comparisonInput(), '2026-12-28');
    expect(result.status).toBe('unclear');
    expect(result.currentRules).toHaveLength(0);
    expect(result.pendingRules).toHaveLength(1);
  });

  it('matches a pair regardless of entry order without changing the quoted clause', () => {
    const result = classifyComparison([reviewedRule()], comparisonInput({
      schemeA: 'National Learning Grant',
      schemeB: 'State Merit Scholarship',
    }), '2026-12-28');
    expect(result.status).toBe('conflict');
    expect(result.currentRules[0].clauseText).toBe(reviewedRule().clauseText);
  });

  it('requires two different schemes and at least one comparison dimension', () => {
    expect(validateComparison(comparisonInput({ schemeB: 'State Merit Scholarship' })).ok).toBe(false);
    expect(validateComparison(comparisonInput({ dimensions: [] })).ok).toBe(false);
    expect(validateComparison(comparisonInput({ dimensions: ['unsupported'] })).ok).toBe(false);
  });

  it('returns all decision limitations and the compared scheme labels', () => {
    const result = classifyComparison([reviewedRule()], comparisonInput(), '2026-12-28');
    expect(result.schemeA).toBe('State Merit Scholarship');
    expect(result.schemeB).toBe('National Learning Grant');
    expect(result.limitations).toHaveLength(5);
  });
});

describe('authority clarification and correction history', () => {
  it('creates practical questions for the authority, including silent and unclear wording', () => {
    const result = classifyComparison([], comparisonInput());
    const questions = buildAuthorityQuestions({ ...result, schemeA: 'Scheme A', schemeB: 'Scheme B' });
    expect(questions.length).toBeGreaterThanOrEqual(5);
    expect(questions.join(' ')).toContain('written clarification');
  });

  it('requires a reason and reviewer identity for correction events', () => {
    expect(createCorrectionEvent(reviewedRule(), { reason: '', actor: '' }).ok).toBe(false);
    expect(createCorrectionEvent(reviewedRule(), { reason: 'Updated guideline issued', actor: 'Policy team' }).ok).toBe(true);
  });

  it('returns a corrected reviewed rule to draft until re-validation', () => {
    const rule = reviewedRule();
    const event = { id: 'event-1', ruleId: rule.id, event: 'correction-requested', reason: 'New circular', actor: 'Policy team', at: '2026-12-28T00:00:00Z' };
    const result = applyCorrectionEvent(rule, event);
    expect(result.ok).toBe(true);
    expect(result.record.confidence).toBe('draft');
    expect(result.record.lineage).toHaveLength(2);
  });

  it('does not apply a correction to a different rule', () => {
    expect(applyCorrectionEvent(reviewedRule(), { ruleId: 'other', id: 'x' }).ok).toBe(false);
  });
});

describe('catalogue import, export and source freshness', () => {
  it('exports a versioned JSON catalogue with a warning', () => {
    const exported = exportCatalogue([reviewedRule()]);
    const parsed = JSON.parse(exported);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.catalogueVersion).toBe(CATALOGUE_VERSION);
    expect(parsed.notice).toContain('require source verification');
  });

  it('round-trips a valid rule through the catalogue import validator', () => {
    const payload = exportCatalogue([reviewedRule()]);
    const result = importCatalogue(payload);
    expect(result.ok).toBe(true);
    expect(result.records).toHaveLength(1);
  });

  it('rejects invalid JSON, wrong schema and duplicate IDs', () => {
    expect(importCatalogue('{broken').ok).toBe(false);
    expect(importCatalogue({ schema: 'other', records: [] }).ok).toBe(false);
    expect(importCatalogue({ schema: 'civic-help-setu.education-benefit-rule-catalogue', records: [reviewedRule(), reviewedRule()] }).ok).toBe(false);
  });

  it('flags missing, stale, recent and future verification dates', () => {
    expect(getSourceFreshness({}).state).toBe('unverified');
    expect(getSourceFreshness({ verifiedAt: '2026-01-01' }, '2026-12-28').state).toBe('stale');
    expect(getSourceFreshness({ verifiedAt: '2026-11-01' }, '2026-12-28').state).toBe('recent');
    expect(getSourceFreshness({ verifiedAt: '2027-01-01' }, '2026-12-28').state).toBe('unknown');
  });

  it('summarizes catalogue review debt without treating placeholders as current rules', () => {
    const summary = summarizeCatalogue(CLAUSE_CATALOGUE, '2026-12-28');
    expect(summary.total).toBe(2);
    expect(summary.currentReviewed).toBe(0);
    expect(summary.draftOrUnverified).toBe(2);
    expect(summary.requiresHumanValidation).toBe(true);
  });
});

describe('privacy and browser workspace persistence', () => {
  it('rejects likely identity numbers, phone numbers, PAN and email in notes', () => {
    for (const value of ['Aadhaar 123456789012', 'Call 9876543210', 'PAN ABCDE1234F', 'student@example.com']) {
      expect(validatePrivacySafeNote(value).ok).toBe(false);
    }
    expect(validatePrivacySafeNote('Ask the office about the next application window.').ok).toBe(true);
  });

  it('persists and reads a local workspace', () => {
    const store = {
      value: null,
      getItem() { return this.value; },
      setItem(_key, value) { this.value = value; },
    };
    const workspace = { rules: [reviewedRule()], comparisons: [], corrections: [] };
    expect(writeWorkspace(workspace, store).ok).toBe(true);
    expect(readWorkspace(store).rules).toHaveLength(1);
  });

  it('handles unavailable and corrupt browser storage without crashing', () => {
    const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    expect(readWorkspace(broken).rules).toEqual([]);
    expect(writeWorkspace({ rules: [], comparisons: [], corrections: [] }, broken).ok).toBe(false);
  });

  it('stores comparison snapshots with matched rule IDs', () => {
    const result = classifyComparison([reviewedRule()], comparisonInput(), '2026-12-28');
    const record = makeComparisonRecord(comparisonInput(), result, () => 'snapshot-1');
    expect(record.id).toBe('snapshot-1');
    expect(record.matchedRuleIds).toEqual(['rule-001']);
    expect(record.note).toContain('re-check');
  });

  it('exposes clear non-fraud and no-silence policy statements', () => {
    expect(getNoFraudNotice()).toContain('never labels a student');
    expect(getSilenceNotice()).toContain('Silence is not a rule');
  });
});
