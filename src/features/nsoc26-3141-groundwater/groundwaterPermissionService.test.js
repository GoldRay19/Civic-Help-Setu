import { describe, expect, it } from 'vitest';
import {
  createExistingWellNote,
  createGroundwaterRule,
  findGroundwaterRuleConflicts,
  getGroundwaterDisclaimer,
  getGroundwaterRuleState,
  validateGroundwaterRule,
} from './groundwaterPermissionService';

const source = {
  authority: 'State Groundwater Authority',
  url: 'https://example.gov.in/groundwater/notification',
  publishedAt: '2026-01-01',
  effectiveFrom: '2026-04-01',
  effectiveTo: '2027-03-31',
  checkedAt: '2026-12-20',
};

const rule = {
  jurisdiction: 'Example District',
  useCategory: 'domestic',
  status: 'required',
  summary: 'Registration is required as stated in the notification.',
  exemptionText: '',
  source,
};

describe('groundwater jurisdiction and use rules', () => {
  it('requires a use category and an official source with effective dates', () => {
    expect(validateGroundwaterRule(rule)).toEqual([]);
    expect(validateGroundwaterRule({ ...rule, useCategory: '' }).join(' ')).toContain('specific use category');
    expect(validateGroundwaterRule({ ...rule, source: null }).length).toBeGreaterThan(0);
  });

  it('keeps rules outside the effective date range from appearing current', () => {
    const record = createGroundwaterRule(rule, 'rule-1').rule;
    expect(getGroundwaterRuleState(record, '2026-12-28').status).toBe('required');
    expect(getGroundwaterRuleState(record, '2028-01-01').status).toBe('out-of-range');
  });

  it('requires explicit source wording before displaying an exemption', () => {
    expect(validateGroundwaterRule({ ...rule, status: 'exempt', exemptionText: '' }).join(' ')).toContain('Exemption wording');
    const record = createGroundwaterRule({ ...rule, status: 'exempt', exemptionText: 'The cited notification exempts the specified category.' }, 'rule-exempt').rule;
    expect(getGroundwaterRuleState(record, '2026-12-28').exemptionText).toContain('cited notification');
  });

  it('detects overlapping source conflicts for the same jurisdiction and use category', () => {
    const first = createGroundwaterRule(rule, 'rule-1').rule;
    const second = createGroundwaterRule({ ...rule, status: 'conditional' }, 'rule-2').rule;
    const otherUse = createGroundwaterRule({ ...rule, useCategory: 'agricultural', status: 'conditional' }, 'rule-3').rule;
    expect(findGroundwaterRuleConflicts([first, second])).toHaveLength(1);
    expect(findGroundwaterRuleConflicts([first, otherUse])).toHaveLength(0);
  });

  it('stores existing-well notes without owner, coordinates or borewell identifiers', () => {
    const result = createExistingWellNote({
      caseLabel: 'Existing well case A',
      useCategory: 'domestic',
      registrationState: 'unknown',
      authorityReference: 'ACK-100',
    }, 'well-1');
    expect(result.ok).toBe(true);
    expect(result.note.privacy).toContain('no-location');
    expect(createExistingWellNote({
      caseLabel: 'Borewell number 123456789',
      useCategory: 'domestic',
      registrationState: 'unknown',
    }).ok).toBe(false);
  });

  it('does not estimate aquifer yield or recommend new extraction', () => {
    expect(getGroundwaterDisclaimer()).toContain('does not estimate aquifer yield');
    expect(getGroundwaterDisclaimer()).toContain('does not encourage new borewell drilling');
  });
});
