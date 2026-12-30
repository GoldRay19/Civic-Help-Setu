import { describe, expect, it } from 'vitest';
import { PUBLIC_DAM_SAFETY_COMMUNITY_INFORMATION_SCENARIOS, buildDomainActionPlan, buildDomainEnquiry, compareDomainRecords, getDomainScenario, scoreDomainReadiness, searchDomainScenarios, summariseDomainCases, validateDomainSource } from './domain-scenarios.js';

describe('Public dam safety notice and downstream community information', () => {
  it('contains 60 individually keyed scenarios', () => { expect(PUBLIC_DAM_SAFETY_COMMUNITY_INFORMATION_SCENARIOS.length).toBe(60); expect(summariseDomainCases().unique).toBe(60); });
  it('searches across topic guidance', () => { expect(searchDomainScenarios('authority').length).toBeGreaterThan(0); expect(searchDomainScenarios('unlikely-query-xyz')).toHaveLength(0); });
  it('resolves known and unknown identifiers', () => { expect(getDomainScenario(PUBLIC_DAM_SAFETY_COMMUNITY_INFORMATION_SCENARIOS[0].id)).toEqual(PUBLIC_DAM_SAFETY_COMMUNITY_INFORMATION_SCENARIOS[0]); expect(getDomainScenario('missing')).toBeNull(); });
  it('builds seven safe action steps', () => { const plan=buildDomainActionPlan(PUBLIC_DAM_SAFETY_COMMUNITY_INFORMATION_SCENARIOS[0],{jurisdiction:'<script>Town'}); expect(plan).toHaveLength(7); expect(plan.join(' ')).not.toContain('<script>'); });
  it('requires an authority, HTTPS source and review date', () => { expect(validateDomainSource({title:'Notice',authority:'Office',sourceUrl:'https://example.gov.in',checkedOn:'2026-12-30'})).toHaveLength(0); expect(validateDomainSource({title:'Notice',authority:'Office',sourceUrl:'http://example.org',checkedOn:''})).toHaveLength(2); });
  it('scores only checked readiness dimensions', () => { const result=scoreDomainReadiness({authority:true,source:true,privacy:true}); expect(result.complete).toBe(3); expect(result.percentage).toBe(30); });
  it('flags duplicate records for manual review', () => { const result=compareDomainRecords({title:'Public record',authority:'District office'},{title:'public record',authority:'District office'}); expect(result.possibleDuplicate).toBe(true); expect(result.instruction).toContain('human review'); });
  it('builds a neutral, sanitised public enquiry', () => { const draft=buildDomainEnquiry({topic:'Public dam safety notice and downstream community information',jurisdiction:'<b>Area',question:'Please clarify'}); expect(draft).not.toContain('<b>'); expect(draft).toContain('does not assert a violation'); });
});
