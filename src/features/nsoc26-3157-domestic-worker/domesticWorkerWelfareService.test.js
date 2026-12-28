import { describe, expect, it } from 'vitest';
import {
  DOMESTIC_WORKER_OFFICIAL_SOURCES,
  DOMESTIC_WORKER_STATES,
  filterDomesticWorkerStates,
  getDomesticWorkerState,
  getEshramBoundaryNotice,
  getRegistrationPrivacyNotice,
  getStateSchemeBoundaryNotice,
  getStateStatusSummary,
  getWorkerSafetyNotice,
  validateNonIdentifyingLabourQuery,
  WELFARE_BENEFIT_CATEGORIES,
  WORKER_REGISTRATION_PREPARATION,
  WORK_AGREEMENT_CHECKLIST,
} from './domesticWorkerWelfareService';

const validQuery = (overrides = {}) => ({
  stateId: 'maharashtra',
  issueType: 'registration',
  date: '2026-12-28',
  details: 'Please confirm the current domestic-worker board registration intake and district office route.',
  ...overrides,
});

describe('state and union territory coverage', () => {
  it('lists all 28 States and 8 Union Territories', () => {
    expect(DOMESTIC_WORKER_STATES).toHaveLength(36);
    expect(DOMESTIC_WORKER_STATES.some((item) => item.name === 'Tamil Nadu')).toBe(true);
    expect(DOMESTIC_WORKER_STATES.some((item) => item.name === 'Delhi')).toBe(true);
    expect(DOMESTIC_WORKER_STATES.some((item) => item.name === 'Ladakh')).toBe(true);
  });

  it('marks Maharashtra and Tamil Nadu with published domestic-worker registration routes', () => {
    expect(getDomesticWorkerState('maharashtra').status).toBe('registration-portal-published');
    expect(getDomesticWorkerState('tamil-nadu').status).toBe('registration-portal-published');
    expect(getDomesticWorkerState('maharashtra').sources.some((source) => source.url.includes('maharashtra.gov.in'))).toBe(true);
    expect(getDomesticWorkerState('tamil-nadu').sources.some((source) => source.url.includes('tnuwwb.tn.gov.in'))).toBe(true);
  });

  it('marks Chhattisgarh as schemes listed but route confirmation required', () => {
    const state = getDomesticWorkerState('chhattisgarh');
    expect(state.status).toBe('welfare-schemes-listed');
    expect(state.caution).toContain('confirm');
  });

  it('does not treat Kerala 2021 Bill as enacted law or an operational registration route', () => {
    const state = getDomesticWorkerState('kerala');
    expect(state.status).toBe('no-dedicated-route-verified');
    expect(state.summary).toContain('Bill, 2021');
    expect(state.caution).toContain('Do not rely on the 2021 Bill as enacted law');
  });

  it('marks unverified jurisdictions as not verified rather than claiming no scheme exists', () => {
    const state = getDomesticWorkerState('assam');
    expect(state.status).toBe('not-verified');
    expect(state.summary).toContain('not a finding that no scheme exists');
    expect(state.registrationUrl).toBe('https://igod.gov.in/');
  });

  it('filters states by name and status and summarises coverage', () => {
    expect(filterDomesticWorkerStates('Tamil').map((item) => item.name)).toEqual(['Tamil Nadu']);
    expect(filterDomesticWorkerStates('', 'registration-portal-published')).toHaveLength(2);
    const summary = getStateStatusSummary();
    expect(summary['registration-portal-published']).toBe(2);
    expect(summary['welfare-schemes-listed']).toBe(1);
  });
});

describe('central e-Shram guidance and sources', () => {
  it('links the e-Shram portal, objectives, FAQs, helpdesk and Social Security Code', () => {
    const urls = DOMESTIC_WORKER_OFFICIAL_SOURCES.map((source) => source.url);
    expect(urls).toContain('https://eshram.gov.in/');
    expect(urls).toContain('https://www.eshram.gov.in/e-shram-objectives');
    expect(urls).toContain('https://www.eshram.gov.in/faqs');
    expect(urls).toContain('https://eshram.gov.in/helpdesk');
    expect(urls.some((url) => url.includes('labour.gov.in'))).toBe(true);
    expect(DOMESTIC_WORKER_OFFICIAL_SOURCES.every((source) => source.checkedAt === '2026-12-28')).toBe(true);
  });

  it('separates e-Shram registration from state board membership and cash benefits', () => {
    expect(getEshramBoundaryNotice()).toContain('not the same as State welfare-board membership');
    expect(getEshramBoundaryNotice()).toContain('does not guarantee a cash payment');
  });

  it('includes registration preparation but directs sensitive data to official channels only', () => {
    expect(WORKER_REGISTRATION_PREPARATION.join(' ')).toContain('Aadhaar-linked mobile');
    expect(WORKER_REGISTRATION_PREPARATION.join(' ')).toContain('registration is free');
    expect(getRegistrationPrivacyNotice()).toContain('does not collect Aadhaar');
  });
});

describe('workplace terms and welfare categories', () => {
  it('includes employment terms for hours, wages, rest, leave and live-in conditions', () => {
    const guidance = WORK_AGREEMENT_CHECKLIST.join(' ');
    expect(guidance).toContain('working days');
    expect(guidance).toContain('wage amount');
    expect(guidance).toContain('weekly rest');
    expect(guidance).toContain('live-in');
  });

  it('describes benefit categories as state-specific and conditional', () => {
    expect(WELFARE_BENEFIT_CATEGORIES.length).toBeGreaterThanOrEqual(5);
    expect(WELFARE_BENEFIT_CATEGORIES.join(' ')).not.toContain('guaranteed');
  });

  it('warns against surrendering identity documents, bank cards and PINs', () => {
    expect(getWorkerSafetyNotice()).toContain('surrender identity documents');
    expect(getWorkerSafetyNotice()).toContain('bank cards');
  });
});

describe('non-identifying labour query drafts', () => {
  it('creates a local non-identifying draft for a State Labour Department query', () => {
    const result = validateNonIdentifyingLabourQuery(validQuery());
    expect(result.ok).toBe(true);
    expect(result.draft.status).toBe('draft-not-submitted');
    expect(result.draft.notice).toContain('has not been sent');
    expect(result.draft).not.toHaveProperty('workerName');
    expect(result.draft).not.toHaveProperty('aadhaar');
  });

  it('rejects Aadhaar, UAN, bank, mobile, address and email details', () => {
    const unsafe = [
      'Aadhaar number 123456789012 is needed for registration.',
      'Please check UAN 123456789012.',
      'Bank account number 123456789012 has not received the benefit.',
      'Mobile number 9876543210 is not working.',
      'Home address should be changed.',
      'Please email me at worker@example.com.',
    ];
    for (const details of unsafe) {
      expect(validateNonIdentifyingLabourQuery(validQuery({ details })).ok).toBe(false);
    }
  });

  it('rejects invalid state, unsupported query type, invalid date and overlong details', () => {
    const result = validateNonIdentifyingLabourQuery(validQuery({
      stateId: 'unknown',
      issueType: 'make-payment',
      date: '2026-02-31',
      details: 'x'.repeat(501),
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('State / UT');
    expect(result.errors.join(' ')).toContain('query type');
    expect(result.errors.join(' ')).toContain('valid query date');
    expect(result.errors.join(' ')).toContain('10 to 500');
  });
});
