import { describe, expect, it } from 'vitest';
import {
  CHECKLIST_ITEMS,
  OFFICIAL_SOURCES,
  SAMPLE_SCENARIOS,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  buildRedactedSummaryText,
  evaluateNotice,
  isValidOfficialHttpsUrl,
  redactPrivateLocationDetails,
} from './records';

function getScenario(id) {
  return SAMPLE_SCENARIOS.find((scenario) => scenario.id === id).draft;
}

describe('electricityRowTreeTrimming records and evaluation logic', () => {
  it('handles emergency utility work without advising obstruction', () => {
    const result = evaluateNotice(getScenario('emergency_hazard'));
    expect(result.emergencyMode).toBe(true);
    expect(result.safetyDirectiveKey).toBe('emergency_do_not_obstruct');
    expect(result.flags.some((flag) => flag.code === 'EMERGENCY_HAZARD_WORK')).toBe(true);
    // Do not raise public-consultation missing warnings for immediate life-safety hazard repairs.
    expect(result.flags.some((flag) => flag.code === 'CONSULTATION_RECORD_MISSING')).toBe(false);
    expect(result.authorizationConclusionForbidden).toBe(true);

    // Ensure none of the supported language directives advise blocking or obstructing crews.
    for (const { code } of SUPPORTED_LANGUAGES) {
      const directive = TRANSLATIONS[code].safetyDirectives.emergency_do_not_obstruct.toLowerCase();
      expect(directive.length).toBeGreaterThan(20);
      expect(directive).not.toMatch(/\b(block|stop the crew|obstruct the repair|prevent emergency)\b/);
    }
  });

  it('never concludes tree removal is authorized or unauthorized when permit record is missing', () => {
    const result = evaluateNotice(getScenario('missing_permit'));
    expect(result.authorizationStatus).toBe('cannot_determine_without_permit');
    expect(result.authorizationConclusionForbidden).toBe(true);
    expect(result.flags.some((flag) => flag.code === 'MISSING_PERMIT_RECORD')).toBe(true);
    expect(result.flags.some((flag) => flag.code === 'CONSULTATION_RECORD_MISSING')).toBe(true);
    expect(result.compensationNotes.relevant).toBe(true);
    expect(result.compensationNotes.suggestedFocusKeys).toContain('compFocusForum');
  });

  it('still requires verifying original order even when permit reference is supplied', () => {
    const result = evaluateNotice(getScenario('routine_with_permit'));
    expect(result.authorizationStatus).toBe('permit_referenced_verify_original');
    expect(result.authorizationConclusionForbidden).toBe(true);
    expect(result.emergencyMode).toBe(false);
    expect(result.safetyDirectiveKey).toBe('general_do_not_obstruct');
    expect(result.flags.some((flag) => flag.code === 'MISSING_PERMIT_RECORD')).toBe(false);
  });

  it('treats pending or unreferenced permits and exemption claims as unverified', () => {
    const pendingResult = evaluateNotice({
      permitRecordStatus: 'attached',
      permitRef: '   ',
    });
    expect(pendingResult.authorizationStatus).toBe('permit_unverified');
    expect(pendingResult.flags.some((flag) => flag.code === 'PERMIT_UNVERIFIED')).toBe(true);

    const exemptResult = evaluateNotice({
      permitRecordStatus: 'exempt_claimed',
      permitRef: '',
    });
    expect(exemptResult.authorizationStatus).toBe('exemption_claimed_verify_record');
    expect(exemptResult.flags.some((flag) => flag.code === 'EXEMPTION_CLAIMED_UNVERIFIED')).toBe(true);
  });

  it('flags changed work dates and computes day difference', () => {
    const result = evaluateNotice(getScenario('changed_date'));
    expect(result.dateComparison.changed).toBe(true);
    expect(result.dateComparison.dayDifference).toBe(7);
    const dateFlag = result.flags.find((flag) => flag.code === 'WORK_DATE_CHANGED');
    expect(dateFlag).toBeTruthy();
    expect(dateFlag.values).toEqual(['2026-12-20', '2026-12-27']);
  });

  it('handles missing proposed work date gracefully', () => {
    const result = evaluateNotice({ proposedWorkDate: '', actualWorkDate: '2026-12-28' });
    expect(result.dateComparison.changed).toBe(false);
    expect(result.flags.some((flag) => flag.code === 'MISSING_PROPOSED_DATE')).toBe(true);
  });

  it('detects multiple agencies and requires separate tracking', () => {
    const result = evaluateNotice(getScenario('multi_agency'));
    expect(result.agencyRouting.hasMultipleAgencies).toBe(true);
    expect(result.agencyRouting.separateTrackingRequired).toBe(true);
    expect(result.agencyRouting.agencies.length).toBeGreaterThanOrEqual(4);
    expect(result.flags.some((flag) => flag.code === 'MULTIPLE_AGENCIES_INVOLVED')).toBe(true);
  });

  it('flags incomplete tree inventories and tree count mismatches', () => {
    const result = evaluateNotice(getScenario('incomplete_inventory'));
    expect(result.inventoryCheck.incomplete).toBe(true);
    expect(result.inventoryCheck.countMismatch).toBe(true);
    expect(result.inventoryCheck.noticeCount).toBe(5);
    expect(result.inventoryCheck.observedCount).toBe(9);
    expect(result.inventoryCheck.missingFields).toContain('species');
    expect(result.inventoryCheck.missingFields).toContain('tag_id');
    const flag = result.flags.find((item) => item.code === 'INCOMPLETE_TREE_INVENTORY');
    expect(flag).toBeTruthy();
    expect(flag.values).toContain('notice=5');
    expect(flag.values).toContain('observed=9');
  });

  it('masks private property location details and personal contact info', () => {
    const sample =
      'Near House No. 42B, Plot #17, Survey No. 118/2, GPS 28.6139, 77.2090, call +91 98765 43210, test@example.org, ID 1234 5678 9012';
    const redacted = redactPrivateLocationDetails(sample);
    expect(redacted.redactedCount).toBeGreaterThanOrEqual(6);
    expect(redacted.detectedTypes).toEqual(
      expect.arrayContaining(['coordinates', 'email', 'phone', 'id_number', 'private_property_ref']),
    );
    expect(redacted.redactedText).not.toContain('42B');
    expect(redacted.redactedText).not.toContain('28.6139');
    expect(redacted.redactedText).not.toContain('98765');
    expect(redacted.redactedText).not.toContain('test@example.org');
    expect(redacted.redactedText).not.toContain('1234 5678 9012');

    const evaluated = evaluateNotice({
      affectedPublicArea: 'Public lane beside Flat 304 and 19.0760, 72.8777',
      statedReason: 'Line clearance near Plot 12',
    });
    expect(evaluated.flags.some((flag) => flag.code === 'PRIVATE_LOCATION_DETECTED')).toBe(true);
    const summary = buildRedactedSummaryText(
      { noticeRef: 'N-1', affectedPublicArea: 'Flat 304' },
      evaluated,
      { utility: [], localAuthority: [] },
      TRANSLATIONS.en,
    );
    expect(summary).toContain('[REDACTED-PRIVATE-REF]');
    expect(summary).toContain('[REDACTED-COORDS]');
    expect(summary).not.toContain('Flat 304');
    expect(summary).not.toContain('19.0760');
  });

  it('includes jurisdiction, verified HTTPS source URL, effective date, and verification status for all official sources', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(4);
    for (const source of OFFICIAL_SOURCES) {
      expect(source.jurisdiction).toBeTruthy();
      expect(isValidOfficialHttpsUrl(source.sourceUrl)).toBe(true);
      expect(source.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(source.lastCheckedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(['verified_official_portal', 'verify_local_update']).toContain(source.verificationStatus);
    }
  });

  it('maintains translation key parity across English, Hindi, and Marathi', () => {
    const baseKeys = Object.keys(TRANSLATIONS.en).sort();
    for (const { code } of SUPPORTED_LANGUAGES) {
      const langKeys = Object.keys(TRANSLATIONS[code]).sort();
      expect(langKeys).toEqual(baseKeys);
      for (const item of CHECKLIST_ITEMS) {
        expect(TRANSLATIONS[code].checklistItems[item.id]).toBeTruthy();
      }
    }
  });
});
