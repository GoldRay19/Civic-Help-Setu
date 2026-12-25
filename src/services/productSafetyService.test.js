import { describe, it, expect } from 'vitest';
import {
  COMMUNITY_INCIDENT_OBSERVATIONS,
  NO_DIAGNOSIS_OR_UNSAFE_CLAIM_DISCLAIMER,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_RECALL_NOTICES,
  OFFICIAL_SOURCES,
  RECORD_CATEGORIES,
  SOURCE_REVIEW_STATES,
  buildRedactedProductSafetyExport,
  containsDiagnosticOrUnsafeDeclaration,
  createChronologyEntry,
  createSourceGovernanceEngine,
  evaluateProductSafetyEvidenceReadiness,
  getAuthoritySourcedSafeHandling,
  hasForbiddenProductSafetyPII,
  isOfficialAuthorityUrl,
  matchOfficialRecallNotices,
  migrateProductSafetyState,
  rollbackProductSafetyState,
  routeProductSafetyChannel,
  searchAndFilterProductSafetyRecords,
  validateAndPrepareEvidenceFile,
} from './productSafetyService.js';
import {
  createSampleChronology,
  createSampleIntake,
  makeMinimalJpegWithExifGps,
  makeMinimalValidPdfWithInfo,
  makeSpoofedHtmlAsPng,
} from '../data/__fixtures__/productSafetyFixtures.js';

describe('productSafetyService (#4902)', () => {
  it('routes product categories and issues to primary sector regulator, consumer channel, and state cell', () => {
    const electrical = routeProductSafetyChannel({
      productCategory: 'electrical_appliances',
      issueType: 'thermal_electrical_hazard',
      jurisdiction: 'Maharashtra',
      isECommerce: true,
    });
    expect(electrical.primaryRegulator.id).toBe('bis');
    expect(electrical.secondaryRegulator.id).toBe('ccpa');
    expect(electrical.consumerComplaintChannel.id).toBe('nch');
    expect(electrical.stateRegulatoryCell.jurisdiction).toBe('Maharashtra');
    expect(electrical.nonDiagnosticBoundary).toBe(NO_DIAGNOSIS_OR_UNSAFE_CLAIM_DISCLAIMER);
    expect(electrical.explicitSubmissionNotice).toBe(OFFICIAL_HANDOFF_NOTICE);

    const lpg = routeProductSafetyChannel({
      productCategory: 'pressure_lpg_cooking',
      issueType: 'gas_pressure_hazard',
    });
    expect(lpg.primaryRegulator.id).toBe('peso');
    expect(lpg.secondaryRegulator.id).toBe('bis');

    const foodTamper = routeProductSafetyChannel({
      productCategory: 'packaged_food_infant',
      issueType: 'missing_mark_or_tampered_batch',
      jurisdiction: 'Delhi',
    });
    expect(foodTamper.primaryRegulator.id).toBe('fssai');
    expect(foodTamper.secondaryRegulator.id).toBe('legal_metrology');
    expect(foodTamper.stateRegulatoryCell.jurisdiction).toBe('Delhi');

    const medical = routeProductSafetyChannel({
      productCategory: 'medicines_devices_cosmetics',
      issueType: 'adverse_medical_cosmetic_event',
    });
    expect(medical.primaryRegulator.id).toBe('cdsco');
  });

  it('evaluates evidence readiness across model, batch, purchase proof, incident date, and observed defect', () => {
    const full = evaluateProductSafetyEvidenceReadiness(createSampleIntake());
    expect(full.readyCount).toBe(5);
    expect(full.isReadyForExternalFiling).toBe(true);
    expect(full.missingItems).toEqual([]);

    const partial = evaluateProductSafetyEvidenceReadiness({
      productCategory: 'electrical_appliances',
      modelNumber: 'X1',
      completedChecklistIds: [],
    });
    expect(partial.isReadyForExternalFiling).toBe(false);
    expect(partial.missingItems).toContain('Batch / Lot / Serial / Expiry');
    expect(partial.missingItems).toContain('Purchase Proof & Seller Trace');
    expect(partial.missingItems).toContain('Incident Date & Context');
    expect(partial.missingItems).toContain('Observed Defect & Sample');
  });

  it('surfaces safe-handling guidance ONLY when sourced from an approved non-conflicting authority', () => {
    const verifiedElectrical = getAuthoritySourcedSafeHandling({
      productCategory: 'electrical_appliances',
      issueType: 'thermal_electrical_hazard',
    });
    expect(verifiedElectrical.verifiedGuidance).toHaveLength(1);
    expect(verifiedElectrical.verifiedGuidance[0].authority).toContain('BIS');
    expect(isOfficialAuthorityUrl(verifiedElectrical.verifiedGuidance[0].officialUrl).valid).toBe(true);

    // Chemical category only has an unverified/conflicting source -> MUST withhold guidance
    const unverifiedChemical = getAuthoritySourcedSafeHandling({
      productCategory: 'household_chemicals_pesticides',
      issueType: 'chemical_contamination_fumes',
    });
    expect(unverifiedChemical.verifiedGuidance).toHaveLength(0);
    expect(unverifiedChemical.withheldCount).toBeGreaterThanOrEqual(1);
    expect(unverifiedChemical.unavailableNotice).toMatch(/unavailable or awaiting verification/i);

    // If a verified source is downgraded to needs_correction, safe-handling must be withheld
    const degradedSources = OFFICIAL_SOURCES.map((s) =>
      s.id === 'src-bis-electrical-safety'
        ? { ...s, reviewStatus: SOURCE_REVIEW_STATES.NEEDS_CORRECTION }
        : s
    );
    const withheldAfterDegrade = getAuthoritySourcedSafeHandling({
      productCategory: 'electrical_appliances',
      issueType: 'thermal_electrical_hazard',
      sources: degradedSources,
    });
    expect(withheldAfterDegrade.verifiedGuidance).toHaveLength(0);
  });

  it('separates official recall notices from consumer complaints and user-submitted incident reports', () => {
    // Inject a user incident report into the recall input array to prove hard filtering
    const mixedInput = [...OFFICIAL_RECALL_NOTICES, ...COMMUNITY_INCIDENT_OBSERVATIONS];
    const matchRes = matchOfficialRecallNotices({
      productCategory: 'electrical_appliances',
      modelNumber: 'SH-RH2000',
      batchCode: 'B26-NOV',
      recalls: mixedInput,
    });
    expect(matchRes.matches).toHaveLength(1);
    expect(matchRes.matches[0].id).toBe('rec-bis-heater-2026-03');
    expect(matchRes.matches.every((m) => m.recordCategory === RECORD_CATEGORIES.OFFICIAL_RECALL_NOTICE)).toBe(true);

    // Zero recall match never certifies safety
    const noMatch = matchOfficialRecallNotices({
      productCategory: 'electrical_appliances',
      modelNumber: 'NON-EXISTENT-999',
    });
    expect(noMatch.matches).toHaveLength(0);
    expect(noMatch.nonClearanceNotice).toMatch(/does NOT certify that a product is safe/i);

    const search = searchAndFilterProductSafetyRecords();
    expect(search.officialRecallMatches.length).toBeGreaterThan(0);
    expect(search.consumerComplaintChannels.length).toBeGreaterThan(0);
    expect(search.userIncidentObservations.length).toBeGreaterThan(0);
    expect(search.userIncidentObservations.every((u) => u.recordOrigin === 'user_incident_report')).toBe(true);
  });

  it('builds private chronologies, blocks PII, and produces redacted exports with audit counts', () => {
    const badEntry = createChronologyEntry({
      occurredAt: '2026-12-18',
      eventType: 'defect_observed',
      summary: 'Called support from 9876543210 and email user@example.com',
    });
    expect(badEntry.ok).toBe(false);

    const goodEntry = createChronologyEntry({
      occurredAt: '2026-12-18',
      eventType: 'defect_observed',
      channel: 'Home kitchen',
      summary: 'Observed melting near plug base after 8 minutes of heating.',
      evidenceRef: 'Photo IMG_01',
    });
    expect(goodEntry.ok).toBe(true);

    const exportRes = buildRedactedProductSafetyExport({
      intake: createSampleIntake({
        observedDefect: 'Smoke near plug. Contact 9876543210 or test@example.in at Flat No. 402.',
        maskedOrderRef: 'Invoice 12345678901234',
      }),
      chronology: createSampleChronology(),
      reviewConfirmed: false,
    });
    expect(exportRes.canExport).toBe(false);
    expect(exportRes.markdownText).not.toContain('9876543210');
    expect(exportRes.markdownText).not.toContain('test@example.in');
    expect(exportRes.markdownText).not.toContain('Flat No. 402');
    expect(exportRes.markdownText).not.toContain('12345678901234');
    expect(exportRes.redactionReport.redactionCount).toBeGreaterThanOrEqual(4);
  });

  it('strips EXIF/GPS/PDF info locally and rejects spoofed attachments', async () => {
    const jpegRes = await validateAndPrepareEvidenceFile({
      name: 'defect.jpg',
      type: 'image/jpeg',
      bytes: makeMinimalJpegWithExifGps(),
    });
    expect(jpegRes.ok).toBe(true);
    expect(jpegRes.attachment.metadataRemoved.length).toBeGreaterThan(0);

    const pdfRes = await validateAndPrepareEvidenceFile({
      name: 'invoice.pdf',
      type: 'application/pdf',
      bytes: makeMinimalValidPdfWithInfo(),
    });
    expect(pdfRes.ok).toBe(true);

    const spoofRes = await validateAndPrepareEvidenceFile({
      name: 'bad.png',
      type: 'image/png',
      bytes: makeSpoofedHtmlAsPng(),
    });
    expect(spoofRes.ok).toBe(false);
  });

  it('enforces source & jurisdiction review rules, blocks diagnostic verdicts, and tracks hash-chained audit', () => {
    expect(containsDiagnosticOrUnsafeDeclaration('Doctor medically diagnosed severe burn')).toBe(true);
    expect(hasForbiddenProductSafetyPII({ aadhaar: '1234 5678 9012' })).toBe(true);

    const engine = createSourceGovernanceEngine();
    const diagReject = engine.submitUserIncidentReport({
      productCategory: 'electrical_appliances',
      summary: 'This item is declared legally unsafe for all households.',
    });
    expect(diagReject.ok).toBe(false);

    // Conflict approval must be blocked (409)
    const conflictDecision = engine.moderateItem(
      { id: 'admin-1', role: 'admin' },
      {
        targetKind: 'source',
        targetId: 'src-state-chemical-unverified',
        decision: SOURCE_REVIEW_STATES.APPROVED,
        reason: 'Trying to approve unresolved conflict',
      }
    );
    expect(conflictDecision.ok).toBe(false);
    expect(conflictDecision.status).toBe(409);

    // Valid flag submission + moderation + appeal
    const subRes = engine.submitSourceFlag({
      sourceId: 'src-cibrc-insecticide-oversight',
      details: 'Last verified date exceeded 90 day review cadence.',
    });
    expect(subRes.ok).toBe(true);
    expect(subRes.submission.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);

    const modReject = engine.moderateItem(
      { id: 'admin-1', role: 'admin' },
      {
        targetKind: 'submission',
        targetId: subRes.submission.id,
        decision: SOURCE_REVIEW_STATES.NEEDS_CORRECTION,
        reason: 'Attach updated CIBRC circular link',
      }
    );
    expect(modReject.ok).toBe(true);
    expect(modReject.auditEntry.entryHash).toBeTruthy();

    const appealRes = engine.appealDecision(
      { id: 'cit-1', role: 'citizen' },
      {
        targetKind: 'submission',
        targetId: subRes.submission.id,
        rationale: 'Updated CIBRC URL from ppqs.gov.in supplied',
      }
    );
    expect(appealRes.ok).toBe(true);
    expect(appealRes.item.reviewStatus).toBe(SOURCE_REVIEW_STATES.AWAITING_VERIFICATION);
  });

  it('migrates v0 state to v1 and rolls back without losing chronology entries', () => {
    const v0 = {
      schemaVersion: 'chs-product-safety/v0',
      consentGranted: true,
      intake: { productCategory: 'packaged_food_infant', modelNumber: 'MF-10' },
      chronology: createSampleChronology(),
    };
    const v1 = migrateProductSafetyState(v0);
    expect(v1.schemaVersion).toBe('chs-product-safety/v1');
    expect(v1.chronology).toHaveLength(3);

    const back = rollbackProductSafetyState(v1);
    expect(back.schemaVersion).toBe('chs-product-safety/v0');
    expect(back.chronology).toHaveLength(3);
    expect(back.intake.modelNumber).toBe('MF-10');
  });
});
