import { describe, expect, it } from 'vitest';
import {
  buildVehicleChecklist,
  createVehicleReceipt,
  createVehicleTimelineEntry,
  createVehicleTransaction,
  getRtoSourceState,
  validateVehicleTransaction,
  VEHICLE_PATHWAYS,
} from './vehicleRcJourneyService';

const transaction = {
  type: 'hypothecation-termination',
  caseLabel: 'Loan closure case A',
  state: 'Example State',
  rtoName: 'Regional Transport Office',
  notes: 'Loan closure certificate requested.',
};

describe('vehicle RC transaction pathways', () => {
  it('keeps sale, inheritance, address, hypothecation and duplicate RC paths separate', () => {
    expect(VEHICLE_PATHWAYS.map((item) => item.value)).toEqual([
      'sale-transfer',
      'inheritance-transfer',
      'address-change',
      'hypothecation-termination',
      'duplicate-rc',
    ]);
  });

  it('validates and stores a private transaction case without vehicle identifiers', () => {
    expect(validateVehicleTransaction(transaction)).toEqual([]);
    expect(createVehicleTransaction(transaction, 'case-1').transaction.privacy).toContain('no-vehicle');
    expect(validateVehicleTransaction({ ...transaction, caseLabel: 'Vehicle registration number ABC1234567' }).join(' ')).toContain('Do not include vehicle identifiers');
  });

  it('requires current RTO source details before labelling the source current', () => {
    expect(getRtoSourceState(null).status).toBe('unknown');
    expect(getRtoSourceState({ authority: 'RTO', url: 'https://example.gov.in', checkedAt: '2020-01-01' }).status).toBe('stale');
    expect(getRtoSourceState({ authority: 'RTO', url: 'https://example.gov.in', checkedAt: '2026-12-20' }).status).toBe('current');
  });

  it('builds transaction-specific steps and warns about official fee confirmation', () => {
    const checklist = buildVehicleChecklist('hypothecation-termination');
    expect(checklist.join(' ')).toContain('financier');
    expect(checklist.join(' ')).toContain('Confirm the notified fee');
  });

  it('records follow-up and receipt references privately', () => {
    const entry = createVehicleTimelineEntry({
      transactionId: 'case-1',
      date: '2026-12-28',
      event: 'Application acknowledged by RTO',
      status: 'acknowledged',
    });
    expect(entry.ok).toBe(true);
    expect(createVehicleTimelineEntry({ transactionId: 'case-1', date: '2026-12-28', event: 'OTP 123456' }).ok).toBe(false);
    const receipt = createVehicleReceipt({ transactionId: 'case-1', date: '2026-12-28', reference: 'ACK-55' });
    expect(receipt.ok).toBe(true);
    expect(receipt.receipt.privateLocal).toBe(true);
  });
});
