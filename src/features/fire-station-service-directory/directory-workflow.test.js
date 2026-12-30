import { describe, expect, it } from 'vitest';
import {
  FIRE_SERVICE_ROUTES,
  buildAuthorityEnquiry,
  getFireServiceRoute,
  routeFireServiceConcern,
  validatePublicStationContact,
} from './authority-routing.js';
import {
  PUBLIC_FIRE_SERVICE_TYPES,
  COVERAGE_REVIEW_DIMENSIONS,
  compareStationEntries,
  getServiceType,
  reviewCoverageAnswers,
  serviceTypeSearch,
  validateStationEntry,
} from './coverage-and-services.js';
import {
  FIRE_SERVICE_SCENARIOS,
  buildScenarioActionList,
  findFireServiceScenarios,
  getFireServiceScenario,
} from './fire-service-scenarios.js';

describe('public fire service directory coverage tools', () => {
  it('provides distinct public service categories with disclosure boundaries', () => {
    expect(PUBLIC_FIRE_SERVICE_TYPES.length).toBeGreaterThanOrEqual(9);
    for (const item of PUBLIC_FIRE_SERVICE_TYPES) {
      expect(item.publicFields.length).toBeGreaterThan(0);
      expect(item.exclusions.length).toBeGreaterThan(0);
    }
  });

  it('searches public service categories', () => {
    expect(serviceTypeSearch('training').some((item) => item.id === 'community-training')).toBe(true);
    expect(serviceTypeSearch('inspection').some((item) => item.id === 'inspection-request')).toBe(true);
    expect(getServiceType('unknown')).toBeNull();
  });

  it('validates public station records and blocks inferred response data', () => {
    const errors = validateStationEntry({ stationName:'Station A', authority:'District fire service', publicAddress:'Public road', sourceUrl:'https://example.gov.in', sourceDate:'2026-12-30', responseTime:'5 minutes' });
    expect(errors.some((item) => item.includes('response times'))).toBe(true);
  });

  it('requires a dated official source and public address', () => {
    expect(validateStationEntry({ stationName:'Station A', authority:'Authority', publicAddress:'', sourceUrl:'http://example.org' }).length).toBeGreaterThan(1);
  });

  it('flags possible duplicate records but does not auto-merge them', () => {
    const result = compareStationEntries(
      { stationName:'Central Fire Station', publicAddress:'Main Road', authority:'District Fire' },
      { stationName:'central fire station', publicAddress:'Main Road', authority:'District Fire' },
    );
    expect(result.possibleDuplicate).toBe(true);
    expect(result.instruction).toContain('do not merge');
  });

  it('scores coverage review dimensions without implying service readiness', () => {
    const result = reviewCoverageAnswers({ source:true, identity:true, date:true });
    expect(result.completed).toBe(3);
    expect(result.outstanding.length).toBe(COVERAGE_REVIEW_DIMENSIONS.length - 3);
  });
});

describe('fire service scenario and authority routing', () => {
  it('provides scenario prompts for common directory questions', () => {
    expect(FIRE_SERVICE_SCENARIOS.length).toBeGreaterThanOrEqual(10);
    expect(findFireServiceScenarios('response time').some((item) => item.id === 'response-time')).toBe(true);
    expect(getFireServiceScenario('unknown')).toBeNull();
  });

  it('includes safe next step and do-not guidance in each scenario', () => {
    for (const scenario of FIRE_SERVICE_SCENARIOS) {
      expect(scenario.safeNextStep.length).toBeGreaterThan(10);
      expect(scenario.doNot.length).toBeGreaterThan(10);
      expect(buildScenarioActionList(scenario).length).toBeGreaterThanOrEqual(4);
    }
  });

  it('routes emergencies separately from routine directory corrections', () => {
    expect(routeFireServiceConcern({ category:'station-record' }).urgency).toBe('routine');
    expect(routeFireServiceConcern({ category:'station-record', immediateDanger:true }).urgency).toBe('immediate');
  });

  it('routes education, inspection and accessibility requests', () => {
    expect(routeFireServiceConcern({ category:'education' }).id).toBe('education');
    expect(routeFireServiceConcern({ category:'inspection' }).id).toBe('inspection');
    expect(routeFireServiceConcern({ category:'accessibility' }).id).toBe('accessibility');
  });

  it('creates a neutral authority enquiry with sanitized user input', () => {
    const note = buildAuthorityEnquiry(getFireServiceRoute('coverage'), { jurisdiction:'<script>District', station:'Central station', question:'Confirm published boundary' });
    expect(note).not.toContain('<script>');
    expect(note).toContain('do not infer coverage');
  });

  it('validates official contact sources and rejects personal phone numbers', () => {
    const errors = validatePublicStationContact({ authority:'Fire service', sourceUrl:'https://example.gov.in', publishedOn:'2026-12-30', personalMobile:true });
    expect(errors.some((item) => item.includes('personal mobile'))).toBe(true);
  });

  it('requires an official HTTPS source and review date for contact entries', () => {
    expect(validatePublicStationContact({ authority:'Fire service', sourceUrl:'http://example.org' }).length).toBeGreaterThan(1);
  });

  it('does not provide an unknown authority route', () => {
    expect(getFireServiceRoute('not-a-route')).toBeNull();
  });
});
