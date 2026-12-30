import { describe, expect, it } from 'vitest';
import { getBloodStockDisclaimer, isLicenceReferencePresent } from './BloodBankLicenceDisclaimer';
describe('blood bank licence disclaimer', () => {
  it('separates licence status from current stock', () => expect(getBloodStockDisclaimer()).toContain('not evidence'));
  it('requires a non-empty licence reference', () => {
    expect(isLicenceReferencePresent('LIC-1')).toBe(true);
    expect(isLicenceReferencePresent(' ')).toBe(false);
  });
});
