import { describe, expect, it } from 'vitest';
import {
  CATALOG_REFERENCE_DATE,
  STATE_AUTHORITY_PROFILES,
  WETLAND_RECORDS,
} from './catalog.js';
import {
  buildRepresentationBrief,
  evaluateBoundaryRecord,
  evaluateSourceFreshness,
  exportRecordsToCsv,
  filterAuthorities,
  filterWetlandRecords,
  resolveChecklistItems,
  resolveStateProfile,
  resolveWetlandRecord,
  validateRepresentationDraft,
} from './guideEngine.js';

describe('wetlandBoundaryGuide domain engine', () => {
  it('evaluates source verification freshness accurately', () => {
    expect(evaluateSourceFreshness('2026-12-23', '2026-12-27').status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-08-01', '2026-12-27').status).toBe('aging');
    expect(evaluateSourceFreshness('2026-03-15', '2026-12-27').status).toBe('stale');
    expect(evaluateSourceFreshness(null, '2026-12-27').status).toBe('unverified');
    expect(evaluateSourceFreshness('2027-02-01', '2026-12-27').status).toBe('unverified');
  });

  it('distinguishes mapped indication from legally notified boundary and never infers illegality', () => {
    const atlas = evaluateBoundaryRecord({
      recordStatus: 'nwia_inventory_atlas',
      scaleDenominator: 50000,
      imageryOrSurveyYear: 2018,
      hasRevenueSchedule: 'missing',
      hasGeoCoordinates: 'partial',
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(atlas.legallyNotified).toBe(false);
    expect(atlas.canInferIllegality).toBe(false);
    expect(atlas.precisionBand).toBe('macro_atlas_scale');
    expect(atlas.halfMmLineWidthMetres).toBe(25);
    expect(atlas.isSurveyStale).toBe(true);
    expect(atlas.nonInferenceVerdict).toContain('Cannot infer illegality');

    const notified = evaluateBoundaryRecord({
      recordStatus: 'rule7_final_notification',
      scaleDenominator: 4000,
      imageryOrSurveyYear: 2024,
      hasRevenueSchedule: 'available',
      hasGeoCoordinates: 'available',
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(notified.legallyNotified).toBe(true);
    expect(notified.canInferIllegality).toBe(false);
    expect(notified.precisionBand).toBe('cadastral_scale');
    expect(notified.halfMmLineWidthMetres).toBe(2);
    expect(notified.hasDiscrepancyOrUncertainty).toBe(false);

    const citizenOverlay = evaluateBoundaryRecord({
      recordStatus: 'citizen_overlay_unverified',
      scaleDenominator: null,
      imageryOrSurveyYear: null,
    });
    expect(citizenOverlay.legallyNotified).toBe(false);
    expect(citizenOverlay.canInferIllegality).toBe(false);
    expect(citizenOverlay.precisionBand).toBe('scale_unknown');
  });

  it('resolves all catalog records and state profiles with verified HTTPS URLs and strips tampered URLs', () => {
    const resolvedRecords = WETLAND_RECORDS.map((r) => resolveWetlandRecord(r));
    expect(resolvedRecords.length).toBeGreaterThanOrEqual(8);
    for (const rec of resolvedRecords) {
      expect(rec.safeSourceUrl).toMatch(/^https:\/\//);
      expect(rec.nonIllegalityNotice).toContain('Cannot infer illegality');
    }

    const resolvedStates = STATE_AUTHORITY_PROFILES.map((s) => resolveStateProfile(s));
    for (const state of resolvedStates) {
      expect(state.safeInventoryUrl).toMatch(/^https:\/\//);
      expect(state.safeAtlasUrl).toMatch(/^https:\/\//);
      expect(state.safeNotificationUrl).toMatch(/^https:\/\//);
    }

    const tampered = resolveWetlandRecord({
      ...WETLAND_RECORDS[0],
      sourceUrl: 'http://indianwetlands.in/',
      notificationRecordUrl: 'https://untrusted.example.com/fake.pdf',
    });
    expect(tampered.safeSourceUrl).toBe('');
    expect(tampered.sourceLinkStatus).toBe('insecure_http');
    expect(tampered.safeNotificationRecordUrl).toBe('');
    expect(tampered.notificationLinkStatus).toBe('unlisted_host');
  });

  it('filters wetland records, checklist items, and competent authorities deterministically', () => {
    const resolved = WETLAND_RECORDS.map((r) => resolveWetlandRecord(r));
    const officialOnly = filterWetlandRecords(resolved, { provenanceType: 'official_portal' });
    expect(officialOnly.every((r) => !r.isIllustrativeDemo)).toBe(true);

    const staleOnly = filterWetlandRecords(resolved, { freshness: 'stale' });
    expect(staleOnly.some((r) => r.id === 'demo-stale-missing-annexure')).toBe(true);

    const kerala = filterWetlandRecords(resolved, { query: 'Ashtamudi' });
    expect(kerala.some((r) => r.id === 'official-kerala-ashtamudi')).toBe(true);

    const checklist = resolveChecklistItems();
    expect(checklist.length).toBe(12);
    expect(checklist.every((item) => item.documentReference && item.safeSourceUrl.startsWith('https://'))).toBe(true);

    const demarcationAuths = filterAuthorities({ roleCategory: 'notification_demarcation' });
    expect(demarcationAuths.length).toBeGreaterThanOrEqual(2);
    expect(demarcationAuths.every((a) => a.safeOfficialUrl.startsWith('https://'))).toBe(true);
  });

  it('rejects PII and overlay-illegality claims in drafts and builds source-backed briefs', () => {
    const badOverlayClaim = validateRepresentationDraft({
      noticeReference: 'DEMO-SWA-2026-014',
      wetlandAndLocation: 'Rampur Wetland, Khasra 142/2',
      selectedGrounds: ['cadastral_schedule_mismatch'],
      factualObservation: 'This map overlay proves illegal encroachment by the developer.',
    });
    expect(badOverlayClaim.valid).toBe(false);
    expect(
      badOverlayClaim.errors.some((e) => e.includes('map overlays or unverified citizen reports')),
    ).toBe(true);

    const badPii = validateRepresentationDraft({
      noticeReference: 'DEMO-SWA-2026-014',
      wetlandAndLocation: 'Rampur Wetland, Khasra 142/2',
      selectedGrounds: ['missing_brief_or_hfl_datum'],
      factualObservation: 'Call 9876543210 for copies.',
    });
    expect(badPii.valid).toBe(false);
    expect(badPii.errors.some((e) => e.includes('phone'))).toBe(true);

    const validDraft = {
      noticeReference: 'DEMO-SWA-2026-014',
      wetlandAndLocation: 'Rampur Marsh, Village Rampur, Khasra 142/2',
      selectedGrounds: ['cadastral_schedule_mismatch', 'missing_brief_or_hfl_datum'],
      factualObservation:
        'Published 1:10,000 map omits Khasra 142/2 listed in the Gazette text schedule and lacks the 10-year Mean HFL datum.',
      authorityQuestions:
        'Please supply the certified 1:4,000 village cadastral sheet and confirm Rule 4 permission status.',
      attachedEvidenceIds: ['chk_inventory_entry', 'chk_rule7_stage'],
    };
    expect(validateRepresentationDraft(validDraft).valid).toBe(true);

    const record = resolveWetlandRecord(
      WETLAND_RECORDS.find((r) => r.id === 'demo-rule7-draft-60day'),
    );
    const brief = buildRepresentationBrief(validDraft, record);
    expect(brief).toContain('CITIZEN WETLAND REPRESENTATION & VERIFICATION BRIEF');
    expect(brief).toContain('DEMO-SWA-2026-014');
    expect(brief).toContain('Legally Notified Boundary?: No / Draft / Unverified');
    expect(brief).toContain('Non-Illegality & Non-Determination Notice');
  });

  it('exports wetland catalog records to CWE-1236-safe CSV', () => {
    const resolved = WETLAND_RECORDS.map((r) => resolveWetlandRecord(r));
    const csv = exportRecordsToCsv(resolved);
    expect(csv.split('\n').length).toBe(resolved.length + 1);
    expect(csv).toContain('"ID","Title","Jurisdiction"');
  });
});
