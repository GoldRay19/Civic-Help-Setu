import { describe, expect, it } from 'vitest';
import {
  getHypothecationCase,
  getHypothecationSafetyNotice,
  getVehicleDeadlineNotice,
  getVehicleFeeNotice,
  getVehicleFormFreshness,
  getVehicleSecurityNotice,
  getVehicleSourcesForTransaction,
  getVehicleState,
  getVehicleStateVariationNotice,
  getVehicleTransaction,
  HYPOTHECATION_CASES,
  VEHICLE_OFFICIAL_SOURCES,
  VEHICLE_RECEIPT_STATUSES,
  VEHICLE_STATES_AND_UTS,
  VEHICLE_TRANSACTIONS,
  validateVehicleReceipt,
  validateVehicleTransactionDraft,
} from './vehicleRcJourneyService';

const validDraft = (overrides = {}) => ({
  stateId: 'uttar-pradesh',
  transactionId: 'sale-within-state',
  rtoName: 'Regional Transport Office Ghaziabad',
  vehicleClass: 'private-lmv',
  referenceAlias: 'family car sale',
  privateNote: 'Confirm buyer document checklist with the RTO.',
  ...overrides,
});

const validReceipt = (overrides = {}) => ({
  transactionId: 'sale-within-state',
  date: '2026-12-28',
  rtoName: 'Regional Transport Office Ghaziabad',
  status: 'submitted',
  alias: 'family car sale',
  note: 'Acknowledgement received; check status after the published timeline.',
  ...overrides,
});

describe('vehicle RC transaction branches', () => {
  it('separates sale, inter-State sale, inheritance, address, hypothecation and duplicate RC', () => {
    expect(VEHICLE_TRANSACTIONS.map((item) => item.id)).toEqual([
      'sale-within-state',
      'sale-interstate',
      'inheritance',
      'address-change',
      'hypothecation-closure',
      'duplicate-rc',
    ]);
    expect(getVehicleTransaction('unknown')).toBeNull();
  });

  it('uses the correct forms for each transaction', () => {
    expect(getVehicleTransaction('sale-within-state').forms).toEqual(['Form 29', 'Form 30']);
    expect(getVehicleTransaction('sale-interstate').forms).toContain('Form 28 (NOC)');
    expect(getVehicleTransaction('inheritance').forms).toContain('Form 31');
    expect(getVehicleTransaction('address-change').forms).toContain('Form 33');
    expect(getVehicleTransaction('hypothecation-closure').forms).toContain('Form 35');
    expect(getVehicleTransaction('duplicate-rc').forms).toContain('Form 26');
  });

  it('includes the published sale, interstate, death and address-change timelines', () => {
    expect(getVehicleDeadlineNotice('sale-within-state')).toContain('14 days');
    expect(getVehicleDeadlineNotice('sale-interstate')).toContain('45 days');
    expect(getVehicleDeadlineNotice('inheritance')).toContain('three months');
    expect(getVehicleDeadlineNotice('address-change')).toContain('14 days');
  });

  it('includes separate NOC and financier steps for inter-State and hypothecation cases', () => {
    expect(getVehicleTransaction('sale-interstate').checklist.join(' ')).toContain('Form 28 NOC');
    expect(getVehicleTransaction('hypothecation-closure').checklist.join(' ')).toContain('no-dues');
    expect(getHypothecationSafetyNotice()).toContain('financier NOC');
  });
});

describe('State / RTO variation and official sources', () => {
  it('covers all 28 States and 8 Union Territories as selectable RTO jurisdictions', () => {
    expect(VEHICLE_STATES_AND_UTS).toHaveLength(36);
    expect(getVehicleState('uttar-pradesh').name).toBe('Uttar Pradesh');
    expect(getVehicleState('delhi').name).toBe('Delhi');
    expect(getVehicleState('unknown')).toBeNull();
  });

  it('does not assume every State / RTO offers the same contactless service', () => {
    expect(getVehicleStateVariationNotice()).toContain('vary by State and RTO');
    expect(getVehicleState('maharashtra').status).toBe('rto-configuration-varies');
    expect(getVehicleState('maharashtra').portalUrl).toContain('vahan.parivahan.gov.in');
  });

  it('links to official VAHAN guidance and forms 26, 28, 29, 30, 31, 33 and 35', () => {
    const ids = VEHICLE_OFFICIAL_SOURCES.map((source) => source.id);
    expect(ids).toEqual(expect.arrayContaining([
      'vahan-portal', 'ownership-guidance', 'address-guidance',
      'hypothecation-guidance', 'duplicate-rc-guidance', 'noc-guidance',
      'form-26', 'form-28', 'form-29', 'form-30', 'form-31', 'form-33', 'form-35',
    ]));
    expect(VEHICLE_OFFICIAL_SOURCES.every((source) => source.url.startsWith('https://'))).toBe(true);
  });

  it('selects only sources relevant to the chosen transaction', () => {
    expect(getVehicleSourcesForTransaction('address-change').map((source) => source.id)).toContain('form-33');
    expect(getVehicleSourcesForTransaction('inheritance').map((source) => source.id)).toContain('form-31');
    expect(getVehicleSourcesForTransaction('hypothecation-closure').map((source) => source.id)).toContain('form-35');
  });

  it('marks sources stale or recent without inventing fee amounts', () => {
    const source = VEHICLE_OFFICIAL_SOURCES[0];
    expect(getVehicleFormFreshness(source, Date.parse('2026-12-28T00:00:00Z')).status).toBe('recent');
    expect(getVehicleFormFreshness(source, Date.parse('2028-01-01T00:00:00Z')).status).toBe('stale');
    expect(getVehicleFeeNotice()).toContain('does not hard-code a fee');
  });
});

describe('hypothecation edge cases', () => {
  it('covers active loan, NOC pending, NOC issued, financier dispute and deceased owner', () => {
    expect(HYPOTHECATION_CASES.map((item) => item.id)).toEqual([
      'loan-active',
      'loan-paid-noc-pending',
      'noc-issued',
      'financier-dispute',
      'owner-deceased',
    ]);
    expect(getHypothecationCase('loan-active').outcome).toContain('Do not use the routine Form 35');
    expect(getHypothecationCase('financier-dispute').outcome).toContain('Resolve the dispute');
    expect(getHypothecationCase('owner-deceased').outcome).toContain('Form 31');
  });
});

describe('transaction draft and receipt privacy', () => {
  it('creates a local transaction draft without vehicle identity numbers', () => {
    const result = validateVehicleTransactionDraft(validDraft());
    expect(result.ok).toBe(true);
    expect(result.draft.status).toBe('draft-preparation');
    expect(result.draft.notice).toContain('not been submitted');
    expect(result.draft).not.toHaveProperty('registrationNumber');
    expect(result.draft).not.toHaveProperty('chassisNumber');
  });

  it('rejects invalid State, transaction, RTO and vehicle class', () => {
    const result = validateVehicleTransactionDraft(validDraft({
      stateId: 'unknown',
      transactionId: 'unknown',
      rtoName: '',
      vehicleClass: 'spaceship',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('State / UT');
    expect(result.errors.join(' ')).toContain('RC transaction');
    expect(result.errors.join(' ')).toContain('RTO');
    expect(result.errors.join(' ')).toContain('vehicle class');
  });

  it('rejects registration numbers, chassis / engine details, OTPs and personal identifiers', () => {
    const unsafe = [
      'Vehicle registration number UP14AB1234 needs transfer.',
      'Full chassis number 12345678901234567 was entered.',
      'OTP 123456 is needed to submit the application.',
      'Aadhaar number must be updated.',
      'Mobile number 9876543210 is registered.',
    ];
    for (const privateNote of unsafe) {
      expect(validateVehicleTransactionDraft(validDraft({ privateNote })).ok).toBe(false);
    }
  });

  it('creates a local receipt log with non-identifying status', () => {
    const result = validateVehicleReceipt(validReceipt());
    expect(result.ok).toBe(true);
    expect(result.receipt.privacy).toBe('local-non-identifying-receipt-log');
  });

  it('rejects sensitive vehicle identifiers and unsupported receipt statuses', () => {
    expect(validateVehicleReceipt(validReceipt({ alias: 'UP14AB1234' })).ok).toBe(false);
    expect(validateVehicleReceipt(validReceipt({ note: 'Chassis number 12345678901234567 is pending.' })).ok).toBe(false);
    expect(validateVehicleReceipt(validReceipt({ status: 'paid-to-agent' })).ok).toBe(false);
  });

  it('rejects impossible receipt dates and private email contact details', () => {
    expect(validateVehicleReceipt(validReceipt({ date: '2026-02-31' })).ok).toBe(false);
    expect(validateVehicleReceipt(validReceipt({ note: 'Contact owner@example.com for the RC update.' })).ok).toBe(false);
  });

  it('defines all application status steps from draft through RC update', () => {
    expect(VEHICLE_RECEIPT_STATUSES).toContain('documents-under-review');
    expect(VEHICLE_RECEIPT_STATUSES).toContain('deficiency-raised');
    expect(VEHICLE_RECEIPT_STATUSES).toContain('rc-updated');
  });

  it('warns not to share VAHAN credentials and full vehicle identifiers', () => {
    expect(getVehicleSecurityNotice()).toContain('VAHAN OTP');
    expect(getVehicleSecurityNotice()).toContain('full chassis / engine number');
  });
});
