import { describe, expect, it } from 'vitest';
import { canPublishLicenceSummary, createLicenceVerification, explainLicenceStage, filterBloodBankChecklist, licenceProgress, licenceStatusLabel, sanitizeFacilityText, summarizeLicenceProgress, validateLicenceRecord } from './GovernmentBloodBankLicenceDirectoryWorkflow';
const rows = [{ id: '1', title: 'Licence reference', detail: 'Check regulator record' }, { id: '2', title: 'Facility address', detail: 'Confirm location' }];
describe('blood bank licence information workflow', () => {
  it('filters checklist by title and detail', () => { expect(filterBloodBankChecklist(rows, 'licence')).toHaveLength(1); expect(filterBloodBankChecklist(rows, 'location')[0].id).toBe('2'); });
  it('returns all checklist items for empty search', () => expect(filterBloodBankChecklist(rows, '')).toHaveLength(2));
  it('calculates bounded progress', () => { expect(licenceProgress(1, 4)).toBe(25); expect(licenceProgress(7, 4)).toBe(100); expect(licenceProgress(0, 0)).toBe(0); });
  it('validates required licence record fields', () => { expect(validateLicenceRecord({ facility: 'Blood Centre', address: 'Town', authority: 'Regulator', validityDate: '2027-01-01', source: 'Official register' }).valid).toBe(true); expect(validateLicenceRecord({}).errors).toHaveLength(5); });
  it('provides stage-specific verification advice', () => { expect(explainLicenceStage('Validity checked')).toContain('dates'); expect(explainLicenceStage('unknown')).toContain('exact facility'); });
  it('does not infer live blood stock from licence information', () => { const record = createLicenceVerification({ facility: 'Centre', authority: 'Authority', source: 'Register' }); expect(record.stockAvailabilityConfirmed).toBe(false); });
  it('requires review before publishing a summary', () => { expect(canPublishLicenceSummary({ facility: 'Centre', source: 'Register', checkedOn: '2026-12-30' }, true)).toBe(true); expect(canPublishLicenceSummary({}, false)).toBe(false); });
  it('summarizes checklist completion', () => expect(summarizeLicenceProgress(rows, ['1'])).toEqual({ total: 2, complete: 1, pending: 1 }));
  it('sanitizes displayed facility text and labels status cautiously', () => { expect(sanitizeFacilityText('<Centre>')).toBe('Centre'); expect(licenceStatusLabel(false, false)).toBe('Status not verified'); });
});
