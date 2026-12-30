import { describe, expect, it } from 'vitest';
import { URBAN_ANIMAL_BIRTH_CONTROL_CONTRACT_TRANSPARENCY_SCENARIOS, buildDomainActionPlan, buildDomainEnquiry, compareDomainRecords, getDomainScenario, scoreDomainReadiness, searchDomainScenarios, summariseDomainCases, validateDomainSource } from './domain-scenarios.js';

describe('Urban animal birth control contract transparency review', () => {
  it('contains a substantial, uniquely keyed domain decision library', () => {
    expect(URBAN_ANIMAL_BIRTH_CONTROL_CONTRACT_TRANSPARENCY_SCENARIOS.length).toBeGreaterThanOrEqual(55);
    expect(summariseDomainCases().unique).toBe(URBAN_ANIMAL_BIRTH_CONTROL_CONTRACT_TRANSPARENCY_SCENARIOS.length);
  });
  it('searches titles and verification guidance', () => {
    expect(searchDomainScenarios('authority').length).toBeGreaterThan(0);
    expect(searchDomainScenarios('not-a-real-topic')).toHaveLength(0);
  });
  it('returns a scenario by exact identifier and safely handles unknown identifiers', () => {
    expect(getDomainScenario(URBAN_ANIMAL_BIRTH_CONTROL_CONTRACT_TRANSPARENCY_SCENARIOS[0].id)).toEqual(URBAN_ANIMAL_BIRTH_CONTROL_CONTRACT_TRANSPARENCY_SCENARIOS[0]);
    expect(getDomainScenario('unknown')).toBeNull();
  });
  it('creates a structured action plan with an explicit safety boundary', () => {
    const plan = buildDomainActionPlan(URBAN_ANIMAL_BIRTH_CONTROL_CONTRACT_TRANSPARENCY_SCENARIOS[0], { jurisdiction: '<script>District' });
    expect(plan.length).toBe(7);
    expect(plan.join(' ')).not.toContain('<script>');
    expect(plan.join(' ')).toContain('Important boundary');
  });
  it('validates authority, secure source and source review date', () => {
    expect(validateDomainSource({ title:'Notice', authority:'Department', sourceUrl:'https://example.gov.in', checkedOn:'2026-12-30' })).toHaveLength(0);
    expect(validateDomainSource({ title:'Notice', authority:'Department', sourceUrl:'http://example.org', checkedOn:'' })).toHaveLength(2);
  });
  it('scores only explicitly completed readiness dimensions', () => {
    const score = scoreDomainReadiness({ authority:true, source:true, privacy:true });
    expect(score.complete).toBe(3);
    expect(score.percentage).toBe(30);
    expect(score.missing).toContain('jurisdiction');
  });
  it('flags possible duplicate references for manual review', () => {
    const result = compareDomainRecords({ title:'Public notice', authority:'District office' }, { title:'public notice', authority:'District office' });
    expect(result.possibleDuplicate).toBe(true);
    expect(result.instruction).toContain('human review');
  });
  it('creates a neutral enquiry without markup injection', () => {
    const draft = buildDomainEnquiry({ topic:'Urban animal birth control contract transparency review', jurisdiction:'<b>Town', question:'Please clarify' });
    expect(draft).not.toContain('<b>');
    expect(draft).toContain('does not make an allegation');
  });
});
