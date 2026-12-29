import { describe, expect, it } from 'vitest';
import { illustrativeDemoBundle, sourceCatalog, validateSourceCatalog } from './catalog.js';
import {
  assessSourceHealth,
  buildPublicCsvExport,
  buildPublicJsonExport,
  buildStageTimeline,
  filterContractLifecycles,
  ingestLifecycleBundle,
  linkContractLifecycles,
  neutralizeCsvCell,
  validateEffectivePeriod,
  validateLifecycleDocument,
} from './model.js';
import { canModerateSubmission, validPublicSubmission } from './submissionModel.js';

const TODAY = '2026-12-29';

describe('procurement lifecycle normalized models, linkage, date validity, and exports', () => {
  it('keeps the official source catalogue strictly validated on HTTPS allowlisted hosts', () => {
    expect(validateSourceCatalog(sourceCatalog)).toEqual([]);
    expect(sourceCatalog.every((item) => item.dataLayer === 'official_catalogue')).toBe(true);
    expect(sourceCatalog.every((item) => item.source.url.startsWith('https://'))).toBe(true);
  });

  it('validates normalized entities and rejects reversed effective periods, PII, and out-of-scope claims', () => {
    expect(
      validateEffectivePeriod({
        id: 'per-bad',
        label: 'Reversed dates',
        validFrom: '2026-12-01',
        validTo: '2026-11-01',
        milestoneDueDate: null,
        inspectionWindowDays: 10,
        paymentReleaseWindowDays: 15,
        timezone: 'Asia/Kolkata',
        periodBasis: 'Contract clause',
      }).join(' '),
    ).toContain('cannot precede validFrom');

    const bundle = ingestLifecycleBundle(illustrativeDemoBundle, TODAY);
    const badDoc = {
      ...illustrativeDemoBundle.documents[0],
      id: 'doc-out-of-scope',
      seriesId: 'series-out-of-scope',
      autoApproved: true,
    };
    expect(
      validateLifecycleDocument(badDoc, {
        today: TODAY,
        authoritiesMap: bundle.authorities,
        locationsMap: bundle.locations,
        periodsMap: bundle.effectivePeriods,
        statusesMap: bundle.statuses,
      }).join(' '),
    ).toContain('Out-of-scope');

    const piiDoc = {
      ...illustrativeDemoBundle.documents[0],
      id: 'doc-pii',
      seriesId: 'series-pii',
      title: 'Call contractor on 9876543210',
    };
    expect(
      validateLifecycleDocument(piiDoc, {
        today: TODAY,
        authoritiesMap: bundle.authorities,
        locationsMap: bundle.locations,
        periodsMap: bundle.effectivePeriods,
        statusesMap: bundle.statuses,
      }).join(' '),
    ).toContain('personal identifiers');
  });

  it('rejects future dates, invalid calendar dates, and flags payment certificates predating awards', () => {
    const mutated = structuredClone(illustrativeDemoBundle);
    mutated.documents.push({
      ...mutated.documents[0],
      id: 'doc-future',
      seriesId: 'series-future',
      eventDate: '2027-02-01',
    });
    mutated.documents.push({
      ...mutated.documents[0],
      id: 'doc-bad-calendar',
      seriesId: 'series-bad-cal',
      eventDate: '2026-02-30',
    });
    // Payment dated earlier than award 2025-11-10
    mutated.documents.push({
      ...mutated.documents[4],
      id: 'doc-early-pay',
      seriesId: 'series-early-pay',
      eventDate: '2025-10-01',
      referenceNumber: 'PAY/EARLY/01',
    });

    const ingested = ingestLifecycleBundle(mutated, TODAY);
    expect(ingested.issues.filter((i) => i.code === 'invalid-document')).toHaveLength(2);

    const linked = linkContractLifecycles(ingested, TODAY);
    const pump = linked.find((c) => c.contractReference === 'DEMO-MUNI-PUMP-2025-01');
    expect(pump.warnings.some((w) => w.includes('precedes award date'))).toBe(true);
  });

  it('deduplicates identical versions, quarantines conflicting copies, and flags missing predecessors', () => {
    const payload = structuredClone(illustrativeDemoBundle);
    // Exact duplicate copy
    payload.documents.push(structuredClone(payload.documents[0]));
    // Conflicting duplicate of doc-demo-solar-ms v1
    payload.documents.push({
      ...structuredClone(payload.documents[6]),
      amountInr: 999999,
    });
    // Version gap: v2 without v1
    payload.documents.push({
      ...structuredClone(payload.documents[2]),
      id: 'doc-orphan-v2',
      seriesId: 'series-orphan',
      version: 2,
      previousVersion: 1,
      referenceNumber: 'ORPHAN-V2',
    });

    const ingested = ingestLifecycleBundle(payload, TODAY);
    expect(ingested.deduplicatedCount).toBe(1);
    expect(ingested.issues.some((i) => i.code === 'conflicting-duplicate')).toBe(true);
    expect(ingested.issues.some((i) => i.code === 'missing-version')).toBe(true);
    expect(ingested.documents.some((d) => d.id === 'doc-demo-solar-ms')).toBe(false);
  });

  it('labels inferred joins explicitly and leaves missing stages as unknown (not non-performance)', () => {
    const ingested = ingestLifecycleBundle(illustrativeDemoBundle, TODAY);
    const linked = linkContractLifecycles(ingested, TODAY);
    const pump = linked.find((c) => c.contractReference === 'DEMO-MUNI-PUMP-2025-01');

    const payDoc = pump.documents.find((d) => d.stage === 'payment');
    expect(payDoc.linkType).toBe('inferred_reference');
    expect(payDoc.joinReason).toContain('Inferred join · unverified');
    expect(pump.derivedIndicators.hasInferredJoin).toBe(true);
    expect(pump.stageCoverage.completion.recorded).toBe(false);
    expect(pump.stageCoverage.completion.note).toContain('not evidence of non-performance');

    const timeline = buildStageTimeline(pump);
    expect(timeline.some((entry) => entry.kind === 'missing_stage' && entry.stage === 'completion')).toBe(true);
  });

  it('detects stale (>90 days) and missing source states and filters deterministically', () => {
    const ingested = ingestLifecycleBundle(illustrativeDemoBundle, TODAY);
    const linked = linkContractLifecycles(ingested, TODAY);
    expect(assessSourceHealth({ lastVerifiedDate: '2026-06-15' }, TODAY).status).toBe('stale');
    expect(assessSourceHealth({ lastVerifiedDate: null }, TODAY).status).toBe('unverified');

    const staleOnly = filterContractLifecycles(linked, { stage: '', statusCode: '', sourceHealth: 'stale', query: '' });
    expect(staleOnly.contracts).toHaveLength(1);
    expect(staleOnly.contracts[0].matchingDocuments[0].id).toBe('doc-demo-pump-insp');

    const reversedRange = filterContractLifecycles(linked, { dateFrom: '2026-12-10', dateTo: '2026-12-01' });
    expect(reversedRange.contracts).toEqual([]);
    expect(reversedRange.dateRangeError).toContain('End date precedes start date');
  });

  it('enforces public submission validation, PII blocking, and moderation permission boundaries', () => {
    const validSub = {
      state: 'Maharashtra',
      district: 'Pune',
      contractReference: 'WO/DEMO/2025/104',
      stage: 'payment',
      category: 'missing_payment_certificate',
      sourceUrl: 'https://eprocure.gov.in/eprocure/app',
      observedOn: '2026-12-28',
      consent: true,
    };
    expect(validPublicSubmission(validSub, TODAY)).toBe(true);
    expect(validPublicSubmission({ ...validSub, consent: false }, TODAY)).toBe(false);
    expect(validPublicSubmission({ ...validSub, sourceUrl: 'https://unofficial.example.com/x' }, TODAY)).toBe(false);
    expect(validPublicSubmission({ ...validSub, district: 'Pune 9876543210' }, TODAY)).toBe(false);
    expect(validPublicSubmission({ ...validSub, observedOn: '2027-01-01' }, TODAY)).toBe(false);

    expect(canModerateSubmission({ ok: true, role: 'citizen', jurisdiction: 'Maharashtra' }, validSub)).toBe(false);
    expect(canModerateSubmission({ ok: true, role: 'admin', jurisdiction: 'Karnataka' }, validSub)).toBe(false);
    expect(canModerateSubmission({ ok: true, role: 'admin', jurisdiction: 'Maharashtra' }, validSub)).toBe(true);
    expect(canModerateSubmission({ ok: true, role: 'admin', jurisdiction: '*' }, validSub)).toBe(true);
  });

  it('preserves source references and disclaimers in JSON/CSV exports and neutralizes formula injection', () => {
    const ingested = ingestLifecycleBundle(illustrativeDemoBundle, TODAY);
    const linked = linkContractLifecycles(ingested, TODAY);
    const jsonExport = buildPublicJsonExport(linked, sourceCatalog, TODAY);

    expect(jsonExport.schemaVersion).toBe(1);
    expect(jsonExport.disclaimer).toContain('No automatic approval');
    expect(jsonExport.sourceReferences.length).toBeGreaterThanOrEqual(sourceCatalog.length + 2);
    expect(jsonExport.sourceReferences.every((ref) => typeof ref.url === 'string' && ref.lastVerifiedDate)).toBe(true);

    const csvExport = buildPublicCsvExport(linked, TODAY);
    expect(csvExport).toContain('SourceURL');
    expect(csvExport).toContain('RetrievedAt');
    expect(csvExport).toContain('LastVerifiedDate');
    expect(csvExport).toContain('Disclaimer');
    expect(neutralizeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
  });
});
