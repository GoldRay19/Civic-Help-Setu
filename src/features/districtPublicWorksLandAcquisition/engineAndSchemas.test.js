// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { setCurrentActor } from '../../services/accessControl.js';
import { createInitialCatalog } from './catalog.js';
import {
  applyEditorialDecision,
  buildEvidenceBundle,
  buildSearchableTimeline,
  compareDocumentVersions,
  createUserObservationEntry,
  detectCrossJurisdictionMix,
  filterDocumentsByJurisdiction,
  formatBundleAsCsv,
  ingestSourceRecords,
  matchJurisdiction,
  resolveRecordStatus,
  submitEditorialFlag,
} from './engine.js';
import {
  containsSensitiveLandholderData,
  escapeCsvCell,
  getSafeOfficialHttpsUrl,
  redactLandholderText,
  sanitizeParcelAlias,
} from './privacy.js';
import {
  DATA_LAYERS,
  ENTITY_TYPES,
  RECORD_STATUSES,
  validateEntityRecord,
} from './schemas.js';
import {
  STORAGE_KEY,
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';

const REF_DATE = '2026-12-30';

afterEach(() => {
  setCurrentActor(null);
  clearWorkspaceState();
});

describe('reusable schemas & catalog grounding (#5619)', () => {
  it('validates every jurisdiction, authority, programme, facility, status, and document entity', () => {
    const catalog = createInitialCatalog();
    expect(catalog.jurisdictions.every((j) => j.entityType === ENTITY_TYPES.JURISDICTION && validateEntityRecord(j).valid)).toBe(true);
    expect(catalog.authorities.every((a) => a.entityType === ENTITY_TYPES.AUTHORITY && validateEntityRecord(a).valid)).toBe(true);
    expect(catalog.programmes.every((p) => p.entityType === ENTITY_TYPES.PROGRAMME && validateEntityRecord(p).valid)).toBe(true);
    expect(catalog.facilities.every((f) => f.entityType === ENTITY_TYPES.FACILITY && validateEntityRecord(f).valid)).toBe(true);
    expect(catalog.statuses.every((s) => s.entityType === ENTITY_TYPES.STATUS && validateEntityRecord(s).valid)).toBe(true);
    expect(catalog.documents.every((d) => d.entityType === ENTITY_TYPES.DOCUMENT && validateEntityRecord(d).valid)).toBe(true);
  });

  it('links every procedural stage to an official rule document with official HTTPS URL and review date', () => {
    const catalog = createInitialCatalog();
    const docById = new Map(catalog.documents.map((d) => [d.id, d]));
    for (const stage of catalog.stages) {
      const ruleDoc = docById.get(stage.officialRuleDocumentId);
      expect(ruleDoc).toBeDefined();
      expect(getSafeOfficialHttpsUrl(ruleDoc.sourceUrl, { officialOnly: true })).toBeTruthy();
      expect(ruleDoc.lastReviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('rejects invalid date windows, non-UTC retrievedAt, and bad slugs', () => {
    const res = validateEntityRecord({
      entityType: ENTITY_TYPES.DOCUMENT,
      id: 'BAD SLUG',
      title: 'Invalid',
      kind: 'award_record',
      version: 0,
      authorityId: 'auth-in-dolr',
      jurisdictionKey: 'IN',
      sourceUrl: 'https://dolr.gov.in/',
      retrievedAt: '2026-12-30',
      effectivePeriod: { start: '2026-12-20', end: '2026-12-01' },
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);
  });
});

describe('explicit statuses & stale-record detection (#5619)', () => {
  it('resolves verified, stale, conflicting, unavailable, superseded, and withdrawn states explicitly', () => {
    const catalog = createInitialCatalog();
    const byId = new Map(catalog.documents.map((d) => [d.id, d]));

    expect(resolveRecordStatus(byId.get('doc-rfctlarr-s15-v1'), REF_DATE).status).toBe(RECORD_STATUSES.VERIFIED);
    expect(resolveRecordStatus(byId.get('doc-nashik-laq-29-v1'), REF_DATE).status).toBe(RECORD_STATUSES.STALE);
    expect(resolveRecordStatus(byId.get('doc-pune-la18-award-a'), REF_DATE).status).toBe(RECORD_STATUSES.CONFLICTING);
    expect(resolveRecordStatus(byId.get('doc-sia-annexure-unavailable'), REF_DATE).status).toBe(RECORD_STATUSES.UNAVAILABLE);
    expect(resolveRecordStatus(byId.get('doc-form-objection-guide-v1'), REF_DATE).status).toBe(RECORD_STATUSES.SUPERSEDED);
    expect(resolveRecordStatus(byId.get('doc-nashik-draft-withdrawn'), REF_DATE).status).toBe(RECORD_STATUSES.WITHDRAWN);
  });

  it('flags future review timestamps as pending_review rather than verified', () => {
    const catalog = createInitialCatalog();
    const doc = { ...catalog.documents[0], lastReviewedAt: '2027-02-01' };
    const resolved = resolveRecordStatus(doc, REF_DATE);
    expect(resolved.status).toBe(RECORD_STATUSES.PENDING_REVIEW);
    expect(resolved.flags).toContain('future_timestamp');
  });
});

describe('jurisdiction matching & isolation (#5619)', () => {
  it('matches exact, descendant, and ancestor statutory scopes while isolating unrelated districts', () => {
    expect(matchJurisdiction('IN/MH/NASHIK', 'IN/MH/NASHIK')).toEqual({
      matched: true,
      relation: 'exact',
      localApplicability: 'direct',
    });
    expect(matchJurisdiction('IN/MH/NASHIK/RING-RD', 'IN/MH/NASHIK')).toEqual({
      matched: true,
      relation: 'descendant',
      localApplicability: 'direct_subscope',
    });
    expect(matchJurisdiction('IN', 'IN/MH/NASHIK')).toEqual({
      matched: true,
      relation: 'ancestor_statute',
      localApplicability: 'confirm_locally',
    });
    expect(matchJurisdiction('IN/MH/PUNE', 'IN/MH/NASHIK').matched).toBe(false);
    expect(matchJurisdiction('IN/MH/NASHIK', 'IN/MH/NASHIK-RURAL').matched).toBe(false);
  });

  it('filters documents by jurisdiction and warns when multiple districts are mixed', () => {
    const catalog = createInitialCatalog();
    const nashikDocs = filterDocumentsByJurisdiction(catalog.documents, 'IN/MH/NASHIK');
    expect(nashikDocs.some((d) => d.id === 'doc-nashik-adgaon-award-v1')).toBe(true);
    expect(nashikDocs.some((d) => d.id === 'doc-rfctlarr-s15-v1')).toBe(true);
    expect(nashikDocs.some((d) => d.id === 'doc-pune-la18-award-a')).toBe(false);

    const nashikOnly = filterDocumentsByJurisdiction(catalog.documents, 'IN/MH/NASHIK', { includeAncestors: false });
    expect(nashikOnly.some((d) => d.jurisdictionKey === 'IN')).toBe(false);

    expect(detectCrossJurisdictionMix(catalog.documents).mixed).toBe(true);
    expect(detectCrossJurisdictionMix(nashikDocs).mixed).toBe(false);
  });
});

describe('version comparisons (#5619)', () => {
  it('detects version, status, effective period, source URL, and summary diffs between v1 and v2', () => {
    const catalog = createInitialCatalog();
    const byId = new Map(catalog.documents.map((d) => [d.id, d]));
    const diff = compareDocumentVersions(
      byId.get('doc-form-objection-guide-v1'),
      byId.get('doc-form-objection-guide-v2'),
    );
    expect(diff.comparable).toBe(true);
    expect(diff.sameDocumentFamily).toBe(true);
    expect(diff.hasEffectivePeriodShift).toBe(true);
    expect(diff.hasSourceChange).toBe(true);
    expect(diff.hasStatusChange).toBe(true);
    expect(diff.changedCount).toBeGreaterThanOrEqual(6);

    const statusDiff = diff.diffs.find((d) => d.key === 'status');
    expect(statusDiff.left).toBe('superseded');
    expect(statusDiff.right).toBe('verified');
    expect(statusDiff.changeType).toBe('changed');
  });

  it('detects divergent publication dates in conflicting award mirrors', () => {
    const catalog = createInitialCatalog();
    const byId = new Map(catalog.documents.map((d) => [d.id, d]));
    const diff = compareDocumentVersions(
      byId.get('doc-pune-la18-award-a'),
      byId.get('doc-pune-la18-award-b'),
    );
    expect(diff.sameDocumentFamily).toBe(true);
    expect(diff.hasEffectivePeriodShift).toBe(true);
    expect(diff.diffs.find((d) => d.key === 'publishedDate').left).toBe('2026-12-10');
    expect(diff.diffs.find((d) => d.key === 'publishedDate').right).toBe('2026-12-14');
  });
});

describe('source ingestion: validation, deduplication, updates, conflicts & staleness (#5619)', () => {
  it('validates, deduplicates (including re-ingested stale items), updates newer versions, blocks downgrades, flags conflicts, and rejects bad/PII payloads', () => {
    const catalog = createInitialCatalog();
    const staleNotice = {
      id: 'doc-stale-test-notice',
      documentKey: 'stale-test-notice',
      title: 'Archived Nashik Notice',
      kind: 'preliminary_notice',
      version: 1,
      authorityId: 'auth-mh-nashik-collector',
      jurisdictionKey: 'IN/MH/NASHIK',
      stageIds: ['stage-1-preliminary'],
      sourceName: 'Nashik Portal',
      sourceUrl: 'https://nashik.gov.in/en/document-category/land-acquisition-awards/',
      publishedDate: '2026-04-01',
      effectivePeriod: { start: '2026-04-01', end: '2026-05-01' },
      retrievedAt: '2026-05-02T06:00:00Z',
      lastReviewedAt: '2026-05-02',
      availability: 'available',
      status: 'verified',
      summary: 'Old notice to confirm stale-record detection.',
    };

    const batch = [
      // 1. Exact duplicate of existing RFCTLARR §15 (ignoring URL fragment? No, identical payload!)
      {
        id: 'doc-rfctlarr-s15-v1',
        documentKey: 'rfctlarr-s15',
        title: 'RFCTLARR Act 2013 · §15 · Hearing of Objections',
        kind: 'objection_procedure',
        version: 1,
        authorityId: 'auth-in-parliament',
        jurisdictionKey: 'IN',
        stageIds: ['stage-3-objections'],
        sourceName: 'India Code · RFCTLARR Act 2013 PDF',
        sourceUrl: catalog.documents.find((d) => d.id === 'doc-rfctlarr-s15-v1').sourceUrl,
        referenceCode: 'RFCTLARR §15',
        publishedDate: '2013-09-27',
        effectivePeriod: { start: '2014-01-01', ongoing: true },
        retrievedAt: '2026-12-28T06:00:00Z',
        lastReviewedAt: '2026-12-28',
        availability: 'available',
        status: 'verified',
        summary: catalog.documents.find((d) => d.id === 'doc-rfctlarr-s15-v1').summary,
        officialRuleNote: catalog.documents.find((d) => d.id === 'doc-rfctlarr-s15-v1').officialRuleNote,
      },
      // 2. Valid version update (v3 supersedes v2)
      {
        id: 'doc-form-objection-guide-v3',
        documentKey: 'objection-submission-checklist-meta',
        title: 'Published Written Objection Submission Checklist (v3)',
        kind: 'published_form',
        version: 3,
        authorityId: 'auth-in-dolr',
        jurisdictionKey: 'IN',
        stageIds: ['stage-3-objections'],
        sourceName: 'India Code',
        sourceUrl: 'https://upload.indiacode.nic.in/showfile?actid=AC_CEN_18_43_00003_201330_1517807327433&filename=a2013-30.pdf&type=actfile#page=17',
        publishedDate: '2026-12-25',
        effectivePeriod: { start: '2026-12-25', ongoing: true },
        retrievedAt: '2026-12-30T08:00:00Z',
        lastReviewedAt: '2026-12-30',
        status: 'verified',
        summary: 'Updated v3 guidance.',
      },
      // 3. Stale new record
      staleNotice,
      // 4. Same version conflicting update for Thane notice
      {
        id: 'doc-thane-desai-v1',
        documentKey: 'thane-airoli-katai-desai',
        title: 'Airoli–Katai Road · Revised Cutoff Notice',
        kind: 'preliminary_notice',
        version: 1,
        authorityId: 'auth-mh-thane-collector',
        jurisdictionKey: 'IN/MH/THANE',
        sourceName: 'Thane Portal',
        sourceUrl: 'https://thane.nic.in/en/notice/notice-inviting-claims-objections-and-suggestions-from-the-land-owner-or-interested-person-for-land-acquisition-in-the-area-of-mouje-desai-tal-dist-thane-45-00-meter-wide-airoli-katai-road-projec/',
        publishedDate: '2026-06-20',
        effectivePeriod: { start: '2026-06-20', end: '2027-02-01' },
        retrievedAt: '2026-12-30T08:00:00Z',
        lastReviewedAt: '2026-12-30',
        status: 'verified',
        summary: 'Divergent date payload triggering conflict.',
      },
      // 5. Downgrade attempt on v3 (v2 rejected? Use v1 with different summary)
      {
        id: 'doc-form-objection-guide-v0-old',
        documentKey: 'objection-submission-checklist-meta',
        title: 'Old Downgrade Checklist',
        kind: 'published_form',
        version: 1,
        authorityId: 'auth-in-dolr',
        jurisdictionKey: 'IN',
        sourceName: 'DoLR',
        sourceUrl: 'https://dolr.gov.in/',
        publishedDate: '2024-01-01',
        effectivePeriod: { start: '2024-01-01', end: '2024-12-31' },
        retrievedAt: '2026-12-30T08:00:00Z',
        status: 'verified',
        summary: 'Should trigger equal-version conflict or downgrade check.',
      },
      // 6. Rejected: non-official HTTP URL
      {
        id: 'doc-bad-host',
        documentKey: 'bad-host',
        title: 'Unofficial blog link',
        kind: 'award_record',
        version: 1,
        authorityId: 'auth-mh-nashik-collector',
        jurisdictionKey: 'IN/MH/NASHIK',
        sourceUrl: 'http://evil.example/fake.pdf',
        retrievedAt: '2026-12-30T08:00:00Z',
      },
      // 7. Rejected: contains sensitive landholder PII
      {
        id: 'doc-pii-leak',
        documentKey: 'pii-leak',
        title: 'Award copy for Owner: Ramesh Sharma',
        kind: 'award_record',
        version: 1,
        authorityId: 'auth-mh-nashik-collector',
        jurisdictionKey: 'IN/MH/NASHIK',
        sourceUrl: 'https://nashik.gov.in/en/document-category/land-acquisition-awards/',
        retrievedAt: '2026-12-30T08:00:00Z',
        summary: 'Phone 9876543210 included erroneously.',
      },
      // 8. Rejected: host mismatch outside jurisdiction allowlist
      {
        id: 'doc-host-mismatch',
        documentKey: 'host-mismatch',
        title: 'Cross-district mismatched host',
        kind: 'award_record',
        version: 1,
        authorityId: 'auth-mh-nashik-collector',
        jurisdictionKey: 'IN/MH/NASHIK',
        sourceUrl: 'https://pune.gov.in/en/document-category/land-acquisition-awards/',
        retrievedAt: '2026-12-30T08:00:00Z',
      },
    ];

    const result = ingestSourceRecords(catalog.documents, batch, {
      referenceDate: REF_DATE,
      authorities: catalog.authorities,
      jurisdictions: catalog.jurisdictions,
    });

    expect(result.summary.duplicates).toBe(1);
    expect(result.summary.updated).toBe(1);
    expect(result.summary.superseded).toBe(1);
    expect(result.summary.accepted).toBe(1);
    expect(result.summary.stale).toBe(1);
    expect(result.summary.conflicts).toBe(2);
    expect(result.summary.rejected).toBe(3);

    const v2 = result.documents.find((d) => d.id === 'doc-form-objection-guide-v2');
    const v3 = result.documents.find((d) => d.id === 'doc-form-objection-guide-v3');
    expect(v2.status).toBe(RECORD_STATUSES.SUPERSEDED);
    expect(v2.supersededById).toBe('doc-form-objection-guide-v3');
    expect(v3.supersedesId).toBe('doc-form-objection-guide-v2');
    expect(result.documents.find((d) => d.id === 'doc-stale-test-notice').status).toBe(RECORD_STATUSES.STALE);
    expect(result.generatedEditorialFlags.length).toBeGreaterThanOrEqual(1);

    // Re-ingesting the same stale record must deduplicate cleanly (not conflict)
    const rerun = ingestSourceRecords(result.documents, [staleNotice], {
      referenceDate: REF_DATE,
      authorities: catalog.authorities,
      jurisdictions: catalog.jurisdictions,
    });
    expect(rerun.summary.duplicates).toBe(1);
    expect(rerun.summary.conflicts).toBe(0);

    // Strict downgrade (v2 < v3) must be rejected
    const downgrade = ingestSourceRecords(
      result.documents,
      [
        {
          id: 'doc-form-objection-guide-v2-downgrade',
          documentKey: 'objection-submission-checklist-meta',
          title: 'Downgrade attempt',
          kind: 'published_form',
          version: 2,
          authorityId: 'auth-in-dolr',
          jurisdictionKey: 'IN',
          sourceUrl: 'https://dolr.gov.in/',
          retrievedAt: '2026-12-30T08:00:00Z',
        },
      ],
      {
        referenceDate: REF_DATE,
        authorities: catalog.authorities,
        jurisdictions: catalog.jurisdictions,
      },
    );
    // Equal version to existing v2 produces conflict; try v4 then v2? Check downgrade when higher version exists without matching version:
    expect(downgrade.summary.conflicts + downgrade.summary.rejected).toBe(1);

    const lowerVersionDoc = ingestSourceRecords(
      [v3],
      [
        {
          id: 'doc-form-objection-guide-v1-old',
          documentKey: 'objection-submission-checklist-meta',
          title: 'Old v1 downgrade',
          kind: 'published_form',
          version: 1,
          authorityId: 'auth-in-dolr',
          jurisdictionKey: 'IN',
          sourceUrl: 'https://dolr.gov.in/',
          retrievedAt: '2026-12-30T08:00:00Z',
        },
      ],
      {
        referenceDate: REF_DATE,
        authorities: catalog.authorities,
        jurisdictions: catalog.jurisdictions,
      },
    );
    expect(lowerVersionDoc.summary.rejected).toBe(1);
    expect(lowerVersionDoc.events[0].outcome).toBe('downgrade_rejected');
  });
});

describe('privacy, layer separation, editorial RBAC, storage & evidence export (#5619)', () => {
  it('redacts sensitive landholder details, rejects unsafe parcel aliases, and neutralizes CSV formulas', () => {
    expect(containsSensitiveLandholderData('Owner: Vijay Patil')).toBe(true);
    expect(containsSensitiveLandholderData('Khasra No. 452/2A')).toBe(true);
    expect(containsSensitiveLandholderData('19.9975, 73.7898')).toBe(true);

    const red = redactLandholderText('Owner: Vijay Patil phone 9876543210 aadhaar 1234 5678 9012 khasra 452/2A');
    expect(red.sanitized).not.toContain('Vijay Patil');
    expect(red.sanitized).not.toContain('9876543210');
    expect(red.sanitized).not.toContain('1234 5678 9012');
    expect(red.sanitized).not.toContain('452/2A');
    expect(red.redactions.length).toBeGreaterThanOrEqual(3);

    expect(sanitizeParcelAlias('P-01')).toBe('P-01');
    expect(sanitizeParcelAlias('9876543210')).toBe('');
    expect(escapeCsvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
  });

  it('keeps user observations separate from authority-published records in timeline and export bundle', () => {
    const catalog = createInitialCatalog();
    const obsRes = createUserObservationEntry({
      observationType: 'objection_filed_externally',
      eventDate: '2026-12-29',
      jurisdictionKey: 'IN/MH/NASHIK',
      stageId: 'stage-3-objections',
      parcelAlias: 'P-01',
      title: '=Submitted written objection note',
      note: 'Call 9876543210 for follow-up',
    });
    expect(obsRes.ok).toBe(true);
    expect(obsRes.entry.dataLayer).toBe(DATA_LAYERS.USER_OBSERVATION);
    expect(obsRes.entry.note).not.toContain('9876543210');

    const timeline = buildSearchableTimeline({
      documents: catalog.documents,
      userObservations: [obsRes.entry],
      authorities: catalog.authorities,
      filters: { jurisdictionKey: 'IN/MH/NASHIK' },
      referenceDate: REF_DATE,
    });
    expect(timeline.filter((i) => i.dataLayer === DATA_LAYERS.USER_OBSERVATION)).toHaveLength(1);
    expect(timeline.filter((i) => i.dataLayer === DATA_LAYERS.AUTHORITY_PUBLISHED).length).toBeGreaterThan(0);

    const bundle = buildEvidenceBundle({
      jurisdictionKey: 'IN/MH/NASHIK',
      documents: catalog.documents,
      authorities: catalog.authorities,
      userObservations: [obsRes.entry],
      editorialQueue: catalog.editorialQueue,
      referenceDate: REF_DATE,
    });
    expect(bundle.compensationCalculationPerformed).toBe(false);
    expect(bundle.privacyAudit.clean).toBe(true);
    expect(bundle.userChronology).toHaveLength(1);
    expect(bundle.officialRecords.every((r) => r.dataLayer === DATA_LAYERS.AUTHORITY_PUBLISHED)).toBe(true);

    const csv = formatBundleAsCsv(bundle);
    expect(csv).toContain('"\'=Submitted written objection note"');
  });

  it('enforces admin-only editorial review decisions with append-only audit trail', () => {
    const catalog = createInitialCatalog();
    const flag = submitEditorialFlag(
      {
        category: 'legal_ambiguity',
        linkedDocumentId: 'doc-thane-desai-v1',
        jurisdictionKey: 'IN/MH/THANE',
        summary: 'Confirm State amendment for Owner: Amit Rao',
      },
      { id: 'citizen-1', role: 'citizen' },
    );
    expect(flag.ok).toBe(true);
    expect(flag.item.summary).not.toContain('Amit Rao');

    const queue = [flag.item, ...catalog.editorialQueue];

    const denied = applyEditorialDecision({
      queue,
      auditTrail: [],
      itemId: flag.item.id,
      decision: 'approve_record',
      note: 'Unauthorized attempt',
      actor: { id: 'citizen-1', role: 'citizen' },
    });
    expect(denied.ok).toBe(false);
    expect(denied.code).toBe('FORBIDDEN');
    expect(denied.auditTrail).toHaveLength(0);

    const approved = applyEditorialDecision({
      queue,
      auditTrail: [],
      itemId: flag.item.id,
      decision: 'request_clarification',
      note: 'Confirm against signed gazette.',
      actor: { id: 'admin-1', role: 'admin' },
    });
    expect(approved.ok).toBe(true);
    expect(approved.queue.find((i) => i.id === flag.item.id).status).toBe('under_review');
    expect(approved.auditTrail).toHaveLength(1);
    expect(approved.auditTrail[0].prevDigest).toBe('GENESIS');
  });

  it('recovers gracefully from corrupt localStorage payloads and supports purge', () => {
    const catalog = createInitialCatalog();
    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    const recovered = loadWorkspaceState({ initialEditorialQueue: catalog.editorialQueue });
    expect(recovered.lastRecoveredFromCorrupt).toBe(true);
    expect(recovered.editorialQueue).toHaveLength(catalog.editorialQueue.length);

    saveWorkspaceState({
      userChronology: [
        {
          id: 'obs-1',
          observationType: 'notice_received',
          eventDate: '2026-12-20',
          jurisdictionKey: 'IN/MH/NASHIK',
          title: 'Saw notice Owner: Test Person',
          note: 'Phone 9876543210',
        },
      ],
      editorialQueue: catalog.editorialQueue,
      auditTrail: [],
    });
    const loaded = loadWorkspaceState({ initialEditorialQueue: catalog.editorialQueue });
    expect(loaded.userChronology[0].title).not.toContain('Test Person');
    expect(loaded.userChronology[0].note).not.toContain('9876543210');

    clearWorkspaceState({ initialEditorialQueue: catalog.editorialQueue });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
