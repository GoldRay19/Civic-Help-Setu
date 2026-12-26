import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  EMERGENCY_CALLOUT,
  FIRE_JURISDICTIONS,
  MISSING_RECORD_LABEL,
  PORTAL_NON_DECLARATION_RULE,
  RECORD_STAGE_DEFINITIONS,
  SAMPLE_BUILDING_RECORDS,
} from './catalog';
import {
  buildCitizenReportChecklist,
  detectRecordConflicts,
  evaluateMixedUseComponents,
  filterBuildingRecords,
  getJurisdictionTerminology,
  resolveBuildingRecord,
  resolveNoticeLineage,
  validatePublicCorrectionSubmission,
} from './explorerEngine';
import {
  redactSensitiveText,
  sanitizeBuildingForPublicDisplay,
  sanitizeOfficialUrl,
  scanRestrictedSecurityContent,
} from './privacy';

describe('explorerEngine — Fire NOC Transparency Explorer (#5495)', () => {
  it('marks built-in building records as synthetic and jurisdiction examples as unverified', () => {
    expect(SAMPLE_BUILDING_RECORDS.length).toBeGreaterThan(0);
    expect(SAMPLE_BUILDING_RECORDS.every((record) => record.dataProvenance === 'synthetic_fixture')).toBe(true);
    expect(FIRE_JURISDICTIONS.filter((j) => j.id !== 'unlisted_municipality').every((j) => !j.verified)).toBe(true);
    expect(getJurisdictionTerminology('delhi_dfs', 'renewal').verified).toBe(false);
  });

  it('explains all five required record types distinctly', () => {
    const keys = RECORD_STAGE_DEFINITIONS.map((d) => d.key);
    expect(keys).toEqual([
      'provisional_clearance',
      'final_noc',
      'renewal',
      'inspection',
      'compliance_notice',
    ]);
    const provisional = RECORD_STAGE_DEFINITIONS.find((d) => d.key === 'provisional_clearance');
    const finalNoc = RECORD_STAGE_DEFINITIONS.find((d) => d.key === 'final_noc');
    expect(provisional.authorizesOccupancy).toBe(false);
    expect(finalNoc.authorizesOccupancy).toBe(true);
  });

  it('handles expired clearances without declaring the building safe or unsafe', () => {
    const raw = SAMPLE_BUILDING_RECORDS.find((r) => r.id === 'rec-expired-market');
    const resolved = resolveBuildingRecord(raw, CATALOG_REFERENCE_DATE);

    expect(resolved.resolvedStatus).toBe('expired');
    expect(resolved.authorityDisplay).toBe('Mumbai Fire Brigade (BMC)');
    expect(resolved.documentDateDisplay).toBe('2024-02-10');
    expect(resolved.validityEndDisplay).toBe('2025-02-09');
    expect(resolved.safetyStatus).toBe('NOT_DETERMINED_BY_PORTAL');
    expect(resolved.safetyDeclarationProhibited).toBe(true);
    expect(resolved.nonDeclarationNotice).toBe(PORTAL_NON_DECLARATION_RULE);
  });

  it('handles pending renewals and distinguishes them from active NOCs', () => {
    const raw = SAMPLE_BUILDING_RECORDS.find((r) => r.id === 'rec-pending-hospital');
    const resolved = resolveBuildingRecord(raw, CATALOG_REFERENCE_DATE);

    expect(resolved.resolvedStatus).toBe('pending_renewal');
    expect(resolved.pendingApplicationNumber).toBe('OBPS-DFS-2026-88412');
    expect(resolved.terminology.officialTerm).toContain('Fire Safety Certificate');
    expect(resolved.safetyStatus).toBe('NOT_DETERMINED_BY_PORTAL');
  });

  it('tracks amended and superseded public notices with lineage', () => {
    const raw = SAMPLE_BUILDING_RECORDS.find((r) => r.id === 'rec-amended-auditorium');
    const resolved = resolveBuildingRecord(raw, CATALOG_REFERENCE_DATE);
    const lineage = resolveNoticeLineage(raw.notices);

    expect(resolved.resolvedStatus).toBe('amended_notice');
    expect(lineage.amendedCount).toBe(1);
    expect(lineage.supersededCount).toBe(1);
    const amended = lineage.orderedNotices.find((n) => n.effectiveStatus === 'amended');
    const superseded = lineage.orderedNotices.find((n) => n.effectiveStatus === 'superseded');
    expect(amended.amendsReference).toBe('TNFRS/CHN/2026/331');
    expect(superseded.referenceNumber).toBe('TNFRS/CHN/2026/331');
  });

  it('evaluates mixed-use buildings across differing component validity cycles', () => {
    const raw = SAMPLE_BUILDING_RECORDS.find((r) => r.id === 'rec-mixed-use-plaza');
    const mixed = evaluateMixedUseComponents(raw, CATALOG_REFERENCE_DATE);
    const resolved = resolveBuildingRecord(raw, CATALOG_REFERENCE_DATE);

    expect(mixed.isMixedUse).toBe(true);
    expect(mixed.hasComponentDiscrepancy).toBe(true);
    expect(mixed.components).toHaveLength(2);
    expect(mixed.components[0].derivedStatus).toBe('expired');
    expect(mixed.components[1].derivedStatus).toBe('active_verified');
    expect(resolved.resolvedStatus).toBe('expired');
    expect(mixed.compositeSummary).toContain('strictest composite rule');
  });

  it('detects and flags conflicting public records across sources without picking a winner', () => {
    const raw = SAMPLE_BUILDING_RECORDS.find((r) => r.id === 'rec-conflicting-transit');
    const conflict = detectRecordConflicts(raw);
    const resolved = resolveBuildingRecord(raw, CATALOG_REFERENCE_DATE);

    expect(conflict.hasConflict).toBe(true);
    expect(conflict.conflicts.length).toBeGreaterThanOrEqual(2);
    expect(resolved.resolvedStatus).toBe('conflicting_records');
    expect(resolved.sourceReferences).toHaveLength(2);
    expect(resolved.safetyStatus).toBe('NOT_DETERMINED_BY_PORTAL');
  });

  it('labels missing or unavailable records clearly for unlisted municipalities', () => {
    const raw = SAMPLE_BUILDING_RECORDS.find((r) => r.id === 'rec-missing-college');
    const resolved = resolveBuildingRecord(raw, CATALOG_REFERENCE_DATE);

    expect(resolved.resolvedStatus).toBe('records_unavailable');
    expect(resolved.hasMissingData).toBe(true);
    expect(resolved.documentDateDisplay).toBe(MISSING_RECORD_LABEL);
    expect(resolved.validityEndDisplay).toBe(MISSING_RECORD_LABEL);
    expect(resolved.lastInspectionDisplay).toBe(MISSING_RECORD_LABEL);
    expect(resolved.referenceDisplay).toBe(MISSING_RECORD_LABEL);
    expect(resolved.missingFields).toEqual(
      expect.arrayContaining([
        'authority',
        'referenceNumber',
        'documentDate',
        'validityEndDate',
        'lastInspectionDate',
        'sourceReferences',
      ]),
    );
  });

  it('supports jurisdiction-specific rules and official terminology', () => {
    const delhi = getJurisdictionTerminology('delhi_dfs', 'final_noc', 'business_office');
    const karnataka = getJurisdictionTerminology('karnataka_ksfes', 'final_noc', 'business_office');
    const mumbai = getJurisdictionTerminology('maharashtra_mfb', 'renewal', 'mercantile');

    expect(delhi.officialTerm).toContain('Fire Safety Certificate (FSC)');
    expect(karnataka.officialTerm).toContain('Fire Clearance Certificate (FCC)');
    expect(mumbai.officialTerm).toContain('Form B');
    expect(delhi.renewalCycle).toBe('3 years');
    expect(mumbai.renewalCycle).toContain('1 year');
  });

  it('strips restricted floor plans, security layouts, and personal data from public display', () => {
    const unsafeRaw = {
      ...SAMPLE_BUILDING_RECORDS[0],
      floorPlanUrl: 'https://internal.example/cad.dwg',
      securityLayout: 'Guard post at gate B',
      cctvLocations: ['Lobby north blind spot'],
      ownerPhone: '+91 9876543210',
      ownerEmail: 'owner@example.com',
      disclosureNotes: 'Contact +91 9876543210 or inspector@example.org for copy.',
    };
    const { sanitized, strippedFields } = sanitizeBuildingForPublicDisplay(unsafeRaw);

    expect(strippedFields).toEqual(
      expect.arrayContaining([
        'floorPlanUrl',
        'securityLayout',
        'cctvLocations',
        'ownerPhone',
        'ownerEmail',
      ]),
    );
    expect(sanitized.floorPlanUrl).toBeUndefined();
    expect(sanitized.securityLayout).toBeUndefined();
    expect(sanitized.disclosureNotes).not.toContain('9876543210');
    expect(sanitized.disclosureNotes).not.toContain('inspector@example.org');
  });

  it('blocks unverified allegations, restricted floor plans, and PII in public notice corrections', () => {
    const allegation = validatePublicCorrectionSubmission({
      noticeType: 'correction',
      title: 'Building is unsafe allegation',
      referenceNumber: 'REF-1',
      sourceUrl: 'https://dfs.delhigovt.nic.in/doc',
      summary: 'Confirmed unsafe due to bribe by official.',
    });
    expect(allegation.valid).toBe(false);

    const floorPlan = validatePublicCorrectionSubmission({
      noticeType: 'correction',
      title: 'Uploaded restricted floor plan',
      referenceNumber: 'REF-2',
      sourceUrl: 'https://dfs.delhigovt.nic.in/doc',
      summary: 'Attaching restricted floor plan and cctv blind spot details.',
    });
    expect(floorPlan.valid).toBe(false);

    const badUrl = validatePublicCorrectionSubmission({
      noticeType: 'correction',
      title: 'Official corrigendum notice',
      referenceNumber: 'DFS/2026/90',
      sourceUrl: 'javascript:alert(1)',
      summary: 'Official portal corrigendum extending inspection date.',
    });
    expect(badUrl.valid).toBe(false);

    const valid = validatePublicCorrectionSubmission({
      noticeType: 'corrigendum',
      title: 'DFS Renewal Docket Date Correction',
      referenceNumber: 'DFS/CORR/2026/104',
      sourceUrl: 'https://dfs.delhigovt.nic.in/notices/104',
      summary: 'Corrigendum corrects validity end date from 2026-03-15 to 2026-04-30 per official docket.',
    });
    expect(valid.valid).toBe(true);
    expect(valid.entry.status).toBe('amended');
  });

  it('builds citizen observation reports with emergency instructions and privacy redaction', () => {
    const resolved = resolveBuildingRecord(SAMPLE_BUILDING_RECORDS[0], CATALOG_REFERENCE_DATE);

    const blocked = buildCitizenReportChecklist({
      checkedIds: ['chk-blocked-exits'],
      observationNotes: 'Here is the cctv blind spot and security layout map.',
      record: resolved,
    });
    expect(blocked.blocked).toBe(true);

    const report = buildCitizenReportChecklist({
      checkedIds: ['chk-blocked-exits', 'chk-fire-lane'],
      observationNotes: 'East corridor exit padlocked; call me at +91 9811122334.',
      record: resolved,
    });
    expect(report.blocked).toBe(false);
    expect(report.redactionApplied).toBe(true);
    expect(report.packetText).toContain('112');
    expect(report.packetText).toContain('101');
    expect(report.packetText).toContain(EMERGENCY_CALLOUT.instruction);
    expect(report.packetText).toContain('DEMONSTRATION WARNING');
    expect(report.packetText).toContain('not evidence about a real building');
    expect(report.packetText).not.toContain('9811122334');
  });

  it('filters records accurately and rejects unsafe URL schemes', () => {
    const resolved = SAMPLE_BUILDING_RECORDS.map((r) =>
      resolveBuildingRecord(r, CATALOG_REFERENCE_DATE),
    );
    expect(filterBuildingRecords(resolved, { category: 'mixed_use' })).toHaveLength(1);
    expect(filterBuildingRecords(resolved, { status: 'conflicting_records' })).toHaveLength(1);
    expect(sanitizeOfficialUrl('http://insecure.gov.in').valid).toBe(false);
    expect(sanitizeOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(sanitizeOfficialUrl('https://dfs.delhigovt.nic.in').valid).toBe(true);
    expect(scanRestrictedSecurityContent('cad blueprint').blocked).toBe(true);
    expect(redactSensitiveText('Aadhaar 1234-5678-9012').text).toContain('XXXX-XXXX-9012');
  });
});
