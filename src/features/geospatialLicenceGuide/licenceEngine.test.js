import { describe, expect, it } from 'vitest';
import {
  EDITORIAL_EXPLANATIONS,
  INITIAL_AUDIT_TRAIL,
  SOURCE_RECORDS,
} from './catalog.js';
import {
  analyzeMashupCompatibility,
  analyzeVersionTimeline,
  assessLocationPrivacyRisk,
  auditDatasetMetadata,
  buildAttributionExample,
  buildClarificationChecklist,
  classifyReuseDecision,
  createLocalAuditEntry,
  detectCustodianConflicts,
  diffDaysUtc,
  evaluateHumanReviewGate,
  evaluateVerificationFreshness,
  fetchGeospatialCatalogue,
  filterCatalogue,
  formatClarificationDraft,
  formatMetadataSummaryCsv,
  formatMetadataSummaryJson,
  parseDatasetRecord,
  parseIsoDateUtc,
  resolveEffectiveRecord,
  safeHttpsUrl,
  sanitizeCsvCell,
} from './licenceEngine.js';

const REF_DATE = '2026-12-27';

describe('catalog integrity and source separation', () => {
  it('keeps SOURCE_RECORDS, EDITORIAL_EXPLANATIONS, and INITIAL_AUDIT_TRAIL frozen and separate', () => {
    expect(Object.isFrozen(SOURCE_RECORDS)).toBe(true);
    expect(Object.isFrozen(EDITORIAL_EXPLANATIONS)).toBe(true);
    expect(Object.isFrozen(INITIAL_AUDIT_TRAIL)).toBe(true);
    for (const record of SOURCE_RECORDS) {
      expect('plainSummary' in record).toBe(false);
      expect('humanReview' in record).toBe(false);
      expect(record.jurisdiction).toBeTruthy();
      expect(record.sourceUrl).toMatch(/^https:\/\//);
    }
  });

  it('uses only valid https:// URLs on all official_reference records', () => {
    const officials = SOURCE_RECORDS.filter((r) => r.dataKind === 'official_reference');
    expect(officials.length).toBeGreaterThanOrEqual(6);
    for (const rec of officials) {
      expect(safeHttpsUrl(rec.sourceUrl)).toMatch(/^https:\/\//);
      expect(safeHttpsUrl(rec.licenceUrl)).toMatch(/^https:\/\//);
    }
  });
});

describe('URL and date boundary utilities', () => {
  it('rejects non-https, javascript:, data:, and credentialed URLs', () => {
    expect(safeHttpsUrl('http://example.gov.in')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('data:text/html,hi')).toBe('');
    expect(safeHttpsUrl('https://user:pass@data.gov.in/')).toBe('');
    expect(safeHttpsUrl('https://data.gov.in/policies')).toBe('https://data.gov.in/policies');
  });

  it('parses valid UTC calendar dates and rejects invalid or non-leap Feb 29', () => {
    expect(parseIsoDateUtc('2024-02-29')).not.toBeNull();
    expect(parseIsoDateUtc('2025-02-29')).toBeNull();
    expect(parseIsoDateUtc('2026-13-01')).toBeNull();
    expect(parseIsoDateUtc('2026-04-31')).toBeNull();
    expect(parseIsoDateUtc('not-a-date')).toBeNull();
    expect(diffDaysUtc('2026-06-30', '2026-12-27')).toBe(180);
    expect(diffDaysUtc('2026-06-29', '2026-12-27')).toBe(181);
  });

  it('evaluates exact stale, warning, fresh, future, missing, and invalid verification boundaries', () => {
    expect(evaluateVerificationFreshness('2026-06-30', REF_DATE, 180, 120).status).toBe('due_soon');
    expect(evaluateVerificationFreshness('2026-06-29', REF_DATE, 180, 120).status).toBe('stale');
    expect(evaluateVerificationFreshness('2026-12-20', REF_DATE, 180, 120).status).toBe('fresh');
    expect(evaluateVerificationFreshness('2026-12-28', REF_DATE, 180, 120).status).toBe('future');
    expect(evaluateVerificationFreshness('', REF_DATE).status).toBe('missing');
    expect(evaluateVerificationFreshness('2025-02-29', REF_DATE).status).toBe('invalid');
  });
});

describe('parsing, validation, and contradiction detection', () => {
  it('parses and sanitizes raw input records without mutating input', () => {
    const raw = {
      id: 'test-1',
      title: '<script>alert(1)</script>Test Layer',
      jurisdiction: 'India',
      sourceUrl: 'javascript:evil()',
      reusePermissions: { commercialReuse: 'permitted', redistribution: 'invalid_val' },
    };
    const res = parseDatasetRecord(raw);
    expect(res.ok).toBe(true);
    expect(res.record.title).toBe('Test Layer');
    expect(res.record.sourceUrl).toBe('');
    expect(res.record.reusePermissions.commercialReuse).toBe('permitted');
    expect(res.record.reusePermissions.redistribution).toBe('unspecified');
    expect(raw.sourceUrl).toBe('javascript:evil()');
  });

  it('rejects records missing id or title', () => {
    expect(parseDatasetRecord(null).ok).toBe(false);
    expect(parseDatasetRecord({ id: '', title: 'Missing ID' }).ok).toBe(false);
  });

  it('flags missing metadata, contradictions, and date-order anomalies on the demo fixture', () => {
    const rec = SOURCE_RECORDS.find((r) => r.id === 'demo-missing-contradictory');
    const audit = auditDatasetMetadata(rec, { referenceDate: REF_DATE });
    const codes = audit.issues.map((i) => i.code);
    expect(audit.hasContradictions).toBe(true);
    expect(codes).toContain('missing_licence_version');
    expect(codes).toContain('missing_attribution_rule');
    expect(codes).toContain('contradictory_open_and_no_commercial');
    expect(codes).toContain('contradictory_open_and_permission_required');
    expect(codes).toContain('dataset_effective_before_publication');
    expect(codes).toContain('stale_verification');
  });

  it('detects multi-custodian conflicts', () => {
    const rec = SOURCE_RECORDS.find((r) => r.id === 'demo-multi-custodian-drainage');
    const conflict = detectCustodianConflicts(rec);
    expect(conflict.hasMultipleCustodians).toBe(true);
    expect(conflict.hasConflict).toBe(true);
    expect(conflict.tiers).toContain('open');
    expect(conflict.tiers).toContain('written_permission');
  });

  it('detects expired link and unavailable source status', () => {
    const rec = SOURCE_RECORDS.find((r) => r.id === 'demo-expired-portal-mirror');
    const audit = auditDatasetMetadata(rec, { referenceDate: REF_DATE });
    const codes = audit.issues.map((i) => i.code);
    expect(codes).toContain('expired_or_broken_link');
    expect(codes).toContain('unavailable_source');
  });

  it('tracks licence revision independently from dataset publication date', () => {
    const soi = SOURCE_RECORDS.find((r) => r.id === 'in-soi-online-maps');
    const timeline = analyzeVersionTimeline(soi);
    expect(timeline.licenceRevisedAfterDataset).toBe(true);
    expect(timeline.datasetPublicationDate).toBe('2021-02-15');
    expect(timeline.licenceEffectiveDate).toBe('2022-12-28');
  });

  it('resolves superseded chains safely and guards against cycles', () => {
    const res = resolveEffectiveRecord('in-ngp-2021-superseded', SOURCE_RECORDS);
    expect(res.cycleDetected).toBe(false);
    expect(res.effective.id).toBe('in-ngp-2022');
    expect(res.chain).toHaveLength(2);

    const cyclic = [
      { id: 'a', supersededById: 'b' },
      { id: 'b', supersededById: 'a' },
    ];
    const cycleRes = resolveEffectiveRecord('a', cyclic);
    expect(cycleRes.cycleDetected).toBe(true);
  });
});

describe('filtering and jurisdiction-specific behavior', () => {
  it('filters by jurisdiction, access tier, flags, multi-custodian, and superseded visibility', () => {
    const ukOnly = filterCatalogue(SOURCE_RECORDS, { jurisdiction: 'United Kingdom (National)' }, { referenceDate: REF_DATE });
    expect(ukOnly.map((r) => r.id)).toEqual(['uk-ogl-v3']);

    const noSuperseded = filterCatalogue(SOURCE_RECORDS, { includeSuperseded: false }, { referenceDate: REF_DATE });
    expect(noSuperseded.some((r) => r.id === 'in-ngp-2021-superseded')).toBe(false);

    const multi = filterCatalogue(SOURCE_RECORDS, { onlyMultiCustodian: true }, { referenceDate: REF_DATE });
    expect(multi.length).toBeGreaterThanOrEqual(3);

    const flagged = filterCatalogue(SOURCE_RECORDS, { onlyFlagged: true }, { referenceDate: REF_DATE });
    expect(flagged.some((r) => r.id === 'in-bhuvan-thematic')).toBe(true);
    expect(flagged.some((r) => r.id === 'demo-missing-contradictory')).toBe(true);
  });

  it('flags cross-jurisdiction and mixed-tier conflicts in mashup compatibility check', () => {
    const lgd = SOURCE_RECORDS.find((r) => r.id === 'in-lgd-godl');
    const uk = SOURCE_RECORDS.find((r) => r.id === 'uk-ogl-v3');
    const highRes = SOURCE_RECORDS.find((r) => r.id === 'in-bhoonidhi-eo-highres');

    const crossJurisdiction = analyzeMashupCompatibility([lgd, uk], { referenceDate: REF_DATE });
    expect(crossJurisdiction.compatible).toBe(false);
    expect(crossJurisdiction.warnings.some((w) => w.includes('Cross-jurisdiction'))).toBe(true);

    const mixedTier = analyzeMashupCompatibility([lgd, highRes], { referenceDate: REF_DATE });
    expect(mixedTier.warnings.some((w) => w.includes('Mixing open datasets'))).toBe(true);
  });
});

describe('decision helper, attribution, checklist, privacy, and exports', () => {
  it('classifies reuse conservatively across open, tiered, and restricted datasets', () => {
    const lgd = SOURCE_RECORDS.find((r) => r.id === 'in-lgd-godl');
    const highRes = SOURCE_RECORDS.find((r) => r.id === 'in-bhoonidhi-eo-highres');
    const coarse = SOURCE_RECORDS.find((r) => r.id === 'in-bhoonidhi-eo-coarse');

    expect(
      classifyReuseDecision(lgd, { commercial: true, derivativeMap: true }, { referenceDate: REF_DATE }).outcome
    ).toBe('proceed_with_attribution');
    expect(
      classifyReuseDecision(highRes, { commercial: true }, { referenceDate: REF_DATE }).outcome
    ).toBe('written_permission_required');
    expect(
      classifyReuseDecision(coarse, { redistributeRaw: true }, { referenceDate: REF_DATE }).outcome
    ).toBe('do_not_reuse_as_planned');
  });

  it('generates safe text-only attribution examples without reproducing map content', () => {
    const lgd = SOURCE_RECORDS.find((r) => r.id === 'in-lgd-godl');
    const text = buildAttributionExample(lgd, {
      format: 'academic_citation',
      accessDate: REF_DATE,
      modified: true,
      additionalSources: 'Ward summary CSV',
    });
    expect(text).toContain('GODL-India');
    expect(text).toContain('https://lgdirectory.gov.in/');
    expect(text).toContain('No official endorsement implied');
    expect(text).toContain('Ward summary CSV');
  });

  it('builds source-linked clarification checklist and redacts PII in drafts', () => {
    const drainage = SOURCE_RECORDS.find((r) => r.id === 'demo-multi-custodian-drainage');
    const items = buildClarificationChecklist(drainage, { referenceDate: REF_DATE });
    expect(items.some((i) => i.category === 'Multiple Custodians' && i.priority === 'critical')).toBe(true);

    const draft = formatClarificationDraft(drainage, items, {
      purpose: 'Contact me at test@example.org or 9876543210 near 19.0760, 72.8777',
    });
    expect(draft).not.toContain('test@example.org');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('19.0760, 72.8777');
    expect(draft).toContain('[REDACTED_EMAIL]');
    expect(draft).toContain('[REDACTED_LOCATION]');
    expect(draft).toContain('does not fabricate contact details');
  });

  it('detects coordinates and personal column names in privacy risk checker', () => {
    const res = assessLocationPrivacyRisk('owner_name, 19.0760, 72.8777, test@example.org');
    expect(res.hasFindings).toBe(true);
    expect(res.coordinatePairsFound).toBe(1);
    expect(res.redactedPreview).toContain('[REDACTED_LOCATION]');
    expect(res.redactedPreview).toContain('[REDACTED_EMAIL]');
  });

  it('neutralizes CSV formula injection and produces verifiable JSON digest', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(sanitizeCsvCell('+cmd')).toBe('"\'+cmd"');
    const csv = formatMetadataSummaryCsv(
      [{ ...SOURCE_RECORDS[0], title: '=MALICIOUS("x")' }],
      { referenceDate: REF_DATE }
    );
    expect(csv).toContain('"\'=MALICIOUS(""x"")"');

    const json = JSON.parse(formatMetadataSummaryJson([SOURCE_RECORDS[0]], { referenceDate: REF_DATE }));
    expect(json.digestFnv1a).toMatch(/^[0-9a-f]{16}$/);
    expect(json.records).toHaveLength(1);
  });

  it('enforces human review gate and validates local audit entries', () => {
    expect(evaluateHumanReviewGate(EDITORIAL_EXPLANATIONS['in-bhoonidhi-eo-coarse']).requiresGate).toBe(true);
    expect(evaluateHumanReviewGate(EDITORIAL_EXPLANATIONS['in-bhuvan-thematic']).requiresGate).toBe(true);
    expect(evaluateHumanReviewGate(EDITORIAL_EXPLANATIONS['in-lgd-godl']).requiresGate).toBe(false);

    expect(createLocalAuditEntry({ datasetId: 'in-lgd-godl', reason: 'too short' }).ok).toBe(false);
    expect(
      createLocalAuditEntry({
        datasetId: 'in-lgd-godl',
        reason: 'Updated licence reference after official Gazette review.',
        sourceUrl: 'javascript:bad()',
      }).ok
    ).toBe(false);
    const valid = createLocalAuditEntry({
      datasetId: 'in-lgd-godl',
      reason: 'Updated licence reference after official Gazette review.',
      sourceUrl: 'https://data.gov.in/government-open-data-license-india',
    });
    expect(valid.ok).toBe(true);
    expect(valid.entry.origin).toBe('local_draft');
  });

  it('handles async loader ready, empty, unavailable, and error modes', async () => {
    expect((await fetchGeospatialCatalogue({ mode: 'ready' })).status).toBe('ready');
    expect((await fetchGeospatialCatalogue({ mode: 'empty' })).status).toBe('empty');
    expect((await fetchGeospatialCatalogue({ mode: 'unavailable' })).status).toBe('unavailable');
    await expect(fetchGeospatialCatalogue({ mode: 'error' })).rejects.toThrow(/Could not retrieve/);
  });
});
