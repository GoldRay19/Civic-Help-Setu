import { describe, expect, it } from 'vitest';
import { EXPLORER_META, FACILITY_CATALOG, OFFICIAL_SOURCES } from './catalog.js';
import {
  isOfficialGovUrl,
  isValidIsoDate,
  validateFacilityRecord,
  validateFeeItem,
  validateReportChecklistInput,
  validateSourceRecord,
} from './schemas.js';

describe('schemas & catalog integrity', () => {
  it('validates real calendar ISO dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('accepts only HTTPS .gov.in and .nic.in URLs and rejects lookalikes', () => {
    expect(isOfficialGovUrl('https://mcdonline.nic.in/portal/cremationDetails')).toBe(true);
    expect(isOfficialGovUrl('https://crsorgi.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('http://crsorgi.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://evil-gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://gov.in.attacker.example/')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates every entry in OFFICIAL_SOURCES and FACILITY_CATALOG', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    expect(sourceIds.size).toBe(OFFICIAL_SOURCES.length);

    OFFICIAL_SOURCES.forEach((source) => {
      const result = validateSourceRecord(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    });

    const facIds = new Set(FACILITY_CATALOG.map((f) => f.id));
    expect(facIds.size).toBe(FACILITY_CATALOG.length);

    FACILITY_CATALOG.forEach((facility) => {
      const result = validateFacilityRecord(facility, sourceIds);
      expect(result.valid, `${facility.id}: ${result.errors.join('; ')}`).toBe(true);
      if (facility.dataKind === 'official_reference') {
        expect(facility.feeItems).toEqual([]);
        expect(facility.isSyntheticExample).toBe(false);
      }
      expect(facility.liveStatusAvailable).toBe(false);
      expect(facility.submitsExternally).toBe(false);
    });
  });

  it('rejects disallowed upload keys, negative fees, and live/submission claims', () => {
    const badSource = {
      ...OFFICIAL_SOURCES[0],
      attachment: 'receipt.jpg',
      lastVerifiedDate: '2020-01-01',
      effectiveFrom: '2024-01-01',
    };
    const srcResult = validateSourceRecord(badSource);
    expect(srcResult.valid).toBe(false);
    expect(srcResult.errors.some((e) => e.includes('Disallowed upload keys'))).toBe(true);
    expect(srcResult.errors.some((e) => e.includes('cannot precede effectiveFrom'))).toBe(true);

    const badFee = validateFeeItem({
      label: 'Invalid fee',
      category: 'statutory_approved',
      amountInr: -50,
      unit: 'per cremation',
      receiptMandatory: true,
    });
    expect(badFee.valid).toBe(false);

    const badFac = validateFacilityRecord({
      ...FACILITY_CATALOG[0],
      liveStatusAvailable: true,
      submitsExternally: true,
    });
    expect(badFac.valid).toBe(false);
    expect(badFac.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('validates unavailable sources require an unavailableReason', () => {
    const result = validateSourceRecord({
      ...OFFICIAL_SOURCES[0],
      freshnessStatus: 'unavailable',
      unavailableReason: '',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('unavailableReason'))).toBe(true);
  });

  it('validates structured report checklist inputs for all three categories', () => {
    const missingErrors = validateReportChecklistInput(
      {
        reportType: 'missing_facility',
        state: '',
        district: '',
        authorityTypeId: '',
        facilityName: 'ab',
        issueSummary: 'too short',
        incidentDate: '2027-01-01',
        areaOrWardNote: '',
      },
      EXPLORER_META.referenceDate,
    );
    expect(missingErrors.valid).toBe(false);
    expect(missingErrors.fieldErrors.state).toBeTruthy();
    expect(missingErrors.fieldErrors.district).toBeTruthy();
    expect(missingErrors.fieldErrors.authorityTypeId).toBeTruthy();
    expect(missingErrors.fieldErrors.facilityName).toBeTruthy();
    expect(missingErrors.fieldErrors.issueSummary).toBeTruthy();
    expect(missingErrors.fieldErrors.incidentDate).toBeTruthy();
    expect(missingErrors.fieldErrors.areaOrWardNote).toBeTruthy();

    const chargeInvalid = validateReportChecklistInput({
      reportType: 'unofficial_charge',
      state: 'Delhi',
      district: 'Central',
      authorityTypeId: 'municipal_corporation',
      facilityName: 'Test Civic Ground',
      issueSummary: 'Extra unreceipted amount was requested at the gate.',
      incidentDate: '2026-12-20',
      amountDemandedInr: '-10',
      amountPublishedInr: 'abc',
    });
    expect(chargeInvalid.valid).toBe(false);
    expect(chargeInvalid.fieldErrors.amountDemandedInr).toBeTruthy();
    expect(chargeInvalid.fieldErrors.amountPublishedInr).toBeTruthy();

    const maintenanceInvalid = validateReportChecklistInput({
      reportType: 'maintenance_failure',
      state: 'Delhi',
      district: 'Central',
      authorityTypeId: 'municipal_corporation',
      facilityName: 'Test Civic Ground',
      issueSummary: 'Lights and drinking water point are non-functional.',
      incidentDate: '2026-12-20',
      maintenanceIssues: [],
    });
    expect(maintenanceInvalid.valid).toBe(false);
    expect(maintenanceInvalid.fieldErrors.maintenanceIssues).toBeTruthy();

    const validResult = validateReportChecklistInput({
      reportType: 'maintenance_failure',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      authorityTypeId: 'municipal_corporation',
      facilityName: 'Ward 5 Civic Crematorium Gate',
      issueSummary: 'Wheelchair ramp approach blocked and fee board missing.',
      incidentDate: '2026-12-20',
      maintenanceIssues: ['accessibility_blocked', 'missing_fee_signage'],
    });
    expect(validResult.valid).toBe(true);
  });
});
