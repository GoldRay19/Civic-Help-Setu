import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  DISCLOSURE_RECORDS,
  DISCLOSURE_VS_COMPLIANCE_RULE,
  MISSING_RECORD_LABEL,
} from './catalog.js';
import {
  buildCorrectionReportText,
  buildVerificationEnquiryText,
  detectDisclosureDiscrepancies,
  evaluateSourceFreshness,
  exportRecordsToCsv,
  filterDisclosureRecords,
  resolveDisclosureRecord,
  resolveJurisdictionContact,
  validateCorrectionReport,
} from './explorerEngine.js';

describe('hazardous waste explorerEngine', () => {
  it('resolves known jurisdictions and falls back safely for unknown IDs', () => {
    expect(resolveJurisdictionContact('maharashtra_mpcb').authorityName).toContain('MPCB');
    const fallback = resolveJurisdictionContact('nonexistent_board');
    expect(fallback.id).toBe('other_unlisted_spcb');
    expect(fallback.portalUrl).toBe('https://cpcb.gov.in/spcbs-pccs');
  });

  it('evaluates source verification freshness deterministically', () => {
    expect(evaluateSourceFreshness('2026-12-20', CATALOG_REFERENCE_DATE).status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-09-12', CATALOG_REFERENCE_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness('2026-03-10', CATALOG_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness(null, CATALOG_REFERENCE_DATE).status).toBe('unverified');
    expect(evaluateSourceFreshness('2027-02-01', CATALOG_REFERENCE_DATE).status).toBe('unverified');
  });

  it('flags Form 2 vs Form 4 quantity discrepancies, broken PDF links, and multi-source conflicts', () => {
    const tnDemo = DISCLOSURE_RECORDS.find((r) => r.id === 'HW-DEMO-TN-103');
    const tnDiff = detectDisclosureDiscrepancies(tnDemo);
    expect(tnDiff.hasDiscrepancy).toBe(true);
    expect(tnDiff.items.some((i) => i.includes('312 TPA') && i.includes('250 TPA'))).toBe(true);

    const kaDemo = DISCLOSURE_RECORDS.find((r) => r.id === 'HW-DEMO-KA-104');
    const kaDiff = detectDisclosureDiscrepancies(kaDemo);
    expect(kaDiff.hasDiscrepancy).toBe(true);
    expect(kaDiff.items.some((i) => i.includes('broken status'))).toBe(true);
  });

  it('preserves explicit unavailable markers and compliance-boundary notice on resolved records', () => {
    const cpcbRef = resolveDisclosureRecord(DISCLOSURE_RECORDS[0], CATALOG_REFERENCE_DATE);
    expect(cpcbRef.isIllustrativeDemo).toBe(false);
    expect(cpcbRef.docketDisplay).toBe(MISSING_RECORD_LABEL);
    expect(cpcbRef.publishedDateDisplay).toBe(MISSING_RECORD_LABEL);
    expect(cpcbRef.validUntilDisplay).toBe(MISSING_RECORD_LABEL);
    expect(cpcbRef.complianceBoundaryNotice).toBe(DISCLOSURE_VS_COMPLIANCE_RULE);
    expect(cpcbRef.safeSourceUrl).toBe('https://cpcb.nic.in/hazardous-waste/');
  });

  it('filters records across jurisdiction, category, status, freshness, origin, and search query', () => {
    const resolved = DISCLOSURE_RECORDS.map((r) =>
      resolveDisclosureRecord(r, CATALOG_REFERENCE_DATE),
    );

    expect(filterDisclosureRecords(resolved, { jurisdictionId: 'gujarat_gpcb' })).toHaveLength(1);
    expect(filterDisclosureRecords(resolved, { category: 'tsdf_operator' })).toHaveLength(1);
    expect(filterDisclosureRecords(resolved, { freshness: 'stale' })).toHaveLength(1);
    expect(
      filterDisclosureRecords(resolved, { provenanceType: 'official_portal_reference' }),
    ).toHaveLength(2);
    expect(filterDisclosureRecords(resolved, { query: '12.1' }).map((r) => r.id)).toEqual([
      'HW-DEMO-MH-101',
    ]);
  });

  it('rejects PII, security secrets, unsafe URLs, and unverified accusations in correction drafts', () => {
    const badPii = validateCorrectionReport({
      issueType: 'broken_link',
      jurisdictionId: 'maharashtra_mpcb',
      targetRecordRef: 'Unit A',
      summary: 'Call inspector at 9876543210 because link is broken.',
    });
    expect(badPii.valid).toBe(false);
    expect(badPii.errors.some((e) => e.includes('phone'))).toBe(true);

    const badAccusation = validateCorrectionReport({
      issueType: 'annual_return_mismatch',
      jurisdictionId: 'tamil_nadu_tnpcb',
      targetRecordRef: 'Unit C',
      summary: 'Confirmed illegal dumping and corrupt officer hid the return.',
    });
    expect(badAccusation.valid).toBe(false);
    expect(badAccusation.errors.some((e) => e.includes('factual and neutral'))).toBe(true);

    const badUrl = validateCorrectionReport({
      issueType: 'broken_link',
      jurisdictionId: 'karnataka_kspcb',
      targetRecordRef: 'TSDF-2023/007',
      sourceUrl: 'http://kspcb.karnataka.gov.in/file.pdf',
      summary: 'Direct PDF link returns HTTP 404 on the state portal.',
    });
    expect(badUrl.valid).toBe(false);
    expect(badUrl.errors.some((e) => e.includes('insecure_http'))).toBe(true);

    const valid = validateCorrectionReport({
      issueType: 'broken_link',
      jurisdictionId: 'karnataka_kspcb',
      targetRecordRef: 'DEMO/KSPCB/TSDF-2023/007',
      sourceUrl: 'https://kspcb.karnataka.gov.in/',
      recipientId: 'spcb_hw_cell',
      summary: 'Archived Form 2 PDF link returns HTTP 404; parent portal loads.',
    });
    expect(valid.valid).toBe(true);
    expect(valid.sanitizedReport.isOfficialFinding).toBe(false);

    const draftText = buildCorrectionReportText(valid.sanitizedReport, valid.routingInfo.jurisdiction);
    expect(draftText).toContain('DEMO/KSPCB/TSDF-2023/007');
    expect(draftText).toContain('RTI / GRIEVANCE GUIDANCE');
  });

  it('builds neutral enquiry text and formula-safe CSV exports', () => {
    const rec = resolveDisclosureRecord(DISCLOSURE_RECORDS[2], CATALOG_REFERENCE_DATE);
    const note = buildVerificationEnquiryText(rec, ['chk-jurisdiction'], 'Check mail a@b.com');
    expect(note).toContain('NON-OFFICIAL');
    expect(note).not.toContain('a@b.com');

    const csv = exportRecordsToCsv([
      {
        ...rec,
        facilityName: '=EVIL()',
      },
    ]);
    expect(csv).toContain('"\'=EVIL()"');
  });
});
