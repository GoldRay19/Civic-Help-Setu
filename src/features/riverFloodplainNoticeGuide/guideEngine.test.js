import { describe, expect, it } from 'vitest';
import { CATALOG_REFERENCE_DATE, FLOODPLAIN_RECORDS } from './catalog.js';
import {
  buildRepresentationPacket,
  evaluateMapUncertainty,
  evaluateSourceFreshness,
  exportRecordsToCsv,
  filterFloodplainRecords,
  resolveFloodplainRecord,
  validateRepresentationDraft,
} from './guideEngine.js';

describe('riverFloodplainNoticeGuide domain engine', () => {
  it('evaluates source verification freshness accurately', () => {
    expect(evaluateSourceFreshness('2026-12-20', '2026-12-27').status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-08-01', '2026-12-27').status).toBe('aging');
    expect(evaluateSourceFreshness('2026-04-10', '2026-12-27').status).toBe('stale');
    expect(evaluateSourceFreshness(null, '2026-12-27').status).toBe('unverified');
  });

  it('calculates map scale line-width ground uncertainty and survey staleness', () => {
    const macro = evaluateMapUncertainty({
      scaleDenominator: 50000,
      surveyYear: 2015,
      datumOrCrs: null,
      hflReturnPeriod: null,
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(macro.precisionBand).toBe('basin_index_only');
    expect(macro.groundPerMmMetres).toBe(50);
    expect(macro.halfMmLineWidthMetres).toBe(25);
    expect(macro.isSurveyStale).toBe(true);
    expect(macro.hasUncertaintyWarnings).toBe(true);
    expect(macro.nonPredictionDisclaimer).toContain('does NOT predict flood depth');

    const cadastral = evaluateMapUncertainty({
      scaleDenominator: 4000,
      surveyYear: 2024,
      datumOrCrs: 'WGS-84 UTM 44N',
      hflReturnPeriod: '100-year HFL',
      fileStatus: 'available',
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(cadastral.precisionBand).toBe('parcel_scale');
    expect(cadastral.halfMmLineWidthMetres).toBe(2);
    expect(cadastral.isSurveyStale).toBe(false);
    expect(cadastral.hasUncertaintyWarnings).toBe(false);

    const missingSheet = evaluateMapUncertainty({
      scaleDenominator: null,
      surveyYear: null,
      fileStatus: 'missing',
    });
    expect(missingSheet.precisionBand).toBe('scale_unknown');
    expect(missingSheet.findings.some((f) => f.includes('missing or unreadable'))).toBe(true);
  });

  it('resolves all catalog records safely and strips any non-allowlisted URLs', () => {
    const resolved = FLOODPLAIN_RECORDS.map((r) => resolveFloodplainRecord(r));
    expect(resolved.length).toBeGreaterThanOrEqual(8);
    for (const item of resolved) {
      expect(item.safeSourceUrl).toMatch(/^https:\/\//);
      expect(item.legalDeterminationDisclaimer).toContain('Not a legal parcel determination');
    }

    const tampered = resolveFloodplainRecord({
      ...FLOODPLAIN_RECORDS[0],
      sourceUrl: 'http://insecure.gov.in/test',
      consultationRecordUrl: 'https://evil.example.com/fake',
    });
    expect(tampered.safeSourceUrl).toBe('');
    expect(tampered.sourceLinkStatus).toBe('insecure_http');
    expect(tampered.safeConsultationRecordUrl).toBe('');
    expect(tampered.consultationLinkStatus).toBe('unlisted_host');
  });

  it('filters records by provenance, stage, freshness, and query', () => {
    const resolved = FLOODPLAIN_RECORDS.map((r) => resolveFloodplainRecord(r));
    const officialOnly = filterFloodplainRecords(resolved, { provenanceType: 'official_portal' });
    expect(officialOnly.every((r) => !r.isIllustrativeDemo)).toBe(true);

    const staleOnly = filterFloodplainRecords(resolved, { freshness: 'stale' });
    expect(staleOnly.length).toBeGreaterThanOrEqual(1);

    const yamuna = filterFloodplainRecords(resolved, { query: 'Yamuna' });
    expect(yamuna.some((r) => r.id === 'official-dda-mpd2041-zone-o')).toBe(true);
  });

  it('rejects PII and unsafe flood/legal claims in representation drafts and builds redacted briefs', () => {
    const badPii = validateRepresentationDraft({
      noticeReference: 'Notice 41',
      parcelReference: 'Village Rampur Khasra 12',
      selectedGrounds: ['map_scale_ambiguity'],
      factualSummary: 'Call me at 9876543210 about this map.',
    });
    expect(badPii.valid).toBe(false);
    expect(badPii.errors.some((e) => e.includes('phone'))).toBe(true);

    const badPrediction = validateRepresentationDraft({
      noticeReference: 'Notice 41',
      parcelReference: 'Village Rampur Khasra 12',
      selectedGrounds: ['outdated_survey_date'],
      factualSummary: 'This plot will never flood and is guaranteed flood-safe.',
    });
    expect(badPrediction.valid).toBe(false);
    expect(badPrediction.errors.some((e) => e.includes('unsafe flood prediction'))).toBe(true);

    const validDraft = {
      noticeReference: 'DEMO-FPZ-2026-041',
      parcelReference: 'Village Rampur, Khasra 142/2, Sheet 4',
      selectedGrounds: ['map_scale_ambiguity', 'outdated_survey_date'],
      factualSummary:
        'Published map is at 1:10,000 scale using a 2017 survey and does not depict the 2021 embankment.',
      hearingQuestions: 'Please provide the 1:4,000 village overlay and CRS datum details.',
      attachedEvidenceIds: ['ev_notice_gazette', 'ev_cadastral_map'],
    };
    expect(validateRepresentationDraft(validDraft).valid).toBe(true);

    const demoRecord = resolveFloodplainRecord(
      FLOODPLAIN_RECORDS.find((r) => r.id === 'demo-draft-floodplain-zoning-2026'),
    );
    const packet = buildRepresentationPacket(validDraft, demoRecord);
    expect(packet).toContain('CITIZEN PUBLIC-OBJECTION & HEARING PREPARATION BRIEF (DRAFT ONLY)');
    expect(packet).toContain('Village Rampur, Khasra 142/2, Sheet 4');
    expect(packet).toContain('1:10,000');
    expect(packet).toContain('NOT an official');
  });

  it('exports records to CWE-1236-safe CSV', () => {
    const resolved = FLOODPLAIN_RECORDS.map((r) => resolveFloodplainRecord(r));
    const csv = exportRecordsToCsv(resolved);
    expect(csv.split('\n').length).toBe(resolved.length + 1);
    expect(csv).toContain('"ID","Title","Jurisdiction"');
  });
});
