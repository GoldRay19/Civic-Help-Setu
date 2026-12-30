// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setCurrentActor } from '../../services/accessControl.js';
import {
  ASSET_INVENTORY_RECORDS,
  RESPONSIBLE_OFFICES,
  SOURCE_DOCUMENTS,
} from './catalog.js';
import {
  buildAssetAndCatchmentIndex,
  buildCitizenPacketJson,
  buildCitizenPacketText,
  buildIndexCsv,
  compareDocumentVersions,
  computeCatchmentPriorityScore,
  computeSummaryMetrics,
  createPrioritizationPacketFromDraft,
  createPublicInfoSubmission,
  evaluateFreshness,
  filterIndexRecords,
  reviewPublicInfoSubmission,
  transitionPacketStatus,
  validateDraftStep,
} from './engine.js';
import {
  containsSensitiveIdentifier,
  escapeCsvCell,
  getSafeHttpsUrl,
  redactSensitiveText,
} from './privacy.js';
import {
  ADMIN_SUBMISSION_STATUSES,
  DEFAULT_REFERENCE_DATE,
  DOCUMENT_LIFECYCLE,
  FRESHNESS_STATES,
  PACKET_STATUSES,
  PRIORITY_TIERS,
  validateAssetRecord,
  validateAuditEvent,
  validateLocation,
  validateResponsibleOffice,
  validateSourceDocument,
} from './schema.js';
import {
  clearWorkspaceState,
  createEmptyDraft,
  hasRecoverableDraft,
  loadWorkspaceState,
  saveWorkspaceState,
  STORAGE_KEY,
} from './storage.js';

describe('schema validation and catalog integrity (#5794)', () => {
  it('validates all responsible offices, source documents, and asset inventory records', () => {
    for (const office of RESPONSIBLE_OFFICES) {
      expect(validateResponsibleOffice(office).valid).toBe(true);
    }
    for (const doc of SOURCE_DOCUMENTS) {
      expect(validateSourceDocument(doc).valid).toBe(true);
    }
    for (const asset of ASSET_INVENTORY_RECORDS) {
      expect(validateAssetRecord(asset).valid).toBe(true);
      expect(
        validateLocation({
          stateCode: asset.stateCode,
          stateName: asset.stateName,
          district: asset.district,
          municipality: asset.municipality,
          jurisdictionKey: asset.jurisdictionKey,
        }).valid,
      ).toBe(true);
    }
  });

  it('rejects cross-authority jurisdictionKey mismatches and invalid superseded/withdrawn docs', () => {
    expect(
      validateAssetRecord({
        ...ASSET_INVENTORY_RECORDS[0],
        stateCode: 'DL',
        jurisdictionKey: 'MH/Mumbai/BMC',
      }).valid,
    ).toBe(false);

    expect(
      validateSourceDocument({
        ...SOURCE_DOCUMENTS[0],
        lifecycleState: DOCUMENT_LIFECYCLE.SUPERSEDED,
        supersededById: null,
      }).valid,
    ).toBe(false);

    expect(
      validateSourceDocument({
        ...SOURCE_DOCUMENTS[0],
        lifecycleState: DOCUMENT_LIFECYCLE.WITHDRAWN,
        withdrawnReason: '',
      }).valid,
    ).toBe(false);

    expect(validateAuditEvent({ eventId: 'e1' }).valid).toBe(false);
  });

  it('includes active, superseded, and withdrawn document states with official HTTPS URLs', () => {
    const states = new Set(SOURCE_DOCUMENTS.map((d) => d.lifecycleState));
    expect(states.has(DOCUMENT_LIFECYCLE.ACTIVE)).toBe(true);
    expect(states.has(DOCUMENT_LIFECYCLE.SUPERSEDED)).toBe(true);
    expect(states.has(DOCUMENT_LIFECYCLE.WITHDRAWN)).toBe(true);
    for (const doc of SOURCE_DOCUMENTS) {
      expect(getSafeHttpsUrl(doc.url, { officialOnly: true })).toMatch(/^https:\/\//);
    }
  });
});

describe('freshness and catchment desilting prioritization honesty (#5794)', () => {
  it('classifies verified, aging, stale, conflicting, incomplete, and unavailable accurately', () => {
    expect(
      evaluateFreshness({ lastVerifiedAt: '2026-12-20', officialUrl: 'https://portal.mcgm.gov.in/' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATES.VERIFIED);

    expect(
      evaluateFreshness({ lastVerifiedAt: '2026-10-01', officialUrl: 'https://site.bbmp.gov.in/' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATES.AGING);

    expect(
      evaluateFreshness({ lastVerifiedAt: '2026-04-12', officialUrl: 'https://e-nagarsewaup.gov.in/' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATES.STALE);

    expect(
      evaluateFreshness({ lastVerifiedAt: '2026-12-20', freshnessOverride: FRESHNESS_STATES.CONFLICTING }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATES.CONFLICTING);

    expect(
      evaluateFreshness({ lastVerifiedAt: null }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATES.INCOMPLETE);

    expect(
      evaluateFreshness({ lastVerifiedAt: '2026-12-20', freshnessOverride: FRESHNESS_STATES.UNAVAILABLE }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATES.UNAVAILABLE);

    expect(
      evaluateFreshness({ lastVerifiedAt: '2026-12-20', officialUrl: 'https://unofficial-blog.example.com/' }, DEFAULT_REFERENCE_DATE).status,
    ).toBe(FRESHNESS_STATES.INCOMPLETE);
  });

  it('computes transparent priority scores when all 5 inputs exist and maps tiers', () => {
    const critical = computeCatchmentPriorityScore(
      {
        floodRecurrenceScore: 90,
        siltationRatioPct: 80,
        outfallBottleneckScore: 85,
        criticalFacilityExposureScore: 90,
        daysSinceLastDesilting: 365,
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(critical.rankable).toBe(true);
    expect(critical.score).toBe(88);
    expect(critical.tier).toBe(PRIORITY_TIERS.CRITICAL);
    expect(critical.coveragePct).toBe(100);

    const low = computeCatchmentPriorityScore(
      {
        floodRecurrenceScore: 15,
        siltationRatioPct: 10,
        outfallBottleneckScore: 15,
        criticalFacilityExposureScore: 20,
        lastDesiltedDate: '2026-12-01',
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(low.rankable).toBe(true);
    expect(low.tier).toBe(PRIORITY_TIERS.LOW);
  });

  it('refuses to fabricate a priority score when any required input is missing', () => {
    const incomplete = computeCatchmentPriorityScore(
      {
        floodRecurrenceScore: 80,
        siltationRatioPct: null,
        outfallBottleneckScore: 70,
        criticalFacilityExposureScore: 80,
        lastDesiltedDate: '2026-05-01',
      },
      DEFAULT_REFERENCE_DATE,
    );
    expect(incomplete.rankable).toBe(false);
    expect(incomplete.score).toBeNull();
    expect(incomplete.tier).toBe(PRIORITY_TIERS.INSUFFICIENT_DATA);
    expect(incomplete.coveragePct).toBe(80);
    expect(incomplete.missingInputs).toContain('siltationRatioPct');
  });
});

describe('jurisdiction isolation, search, sorting, and document diff (#5794)', () => {
  it('flags mixed authorities on unfiltered view and isolates single municipality cleanly', () => {
    const all = buildAssetAndCatchmentIndex({ referenceDate: DEFAULT_REFERENCE_DATE });
    const unfiltered = filterIndexRecords(all, {});
    expect(unfiltered.mixedAuthoritiesDetected).toBe(true);
    expect(unfiltered.totalCount).toBeGreaterThan(ASSET_INVENTORY_RECORDS.length);

    const bmcOnly = filterIndexRecords(all, {
      stateCode: 'MH',
      district: 'Mumbai',
      municipality: 'BMC (Storm Water Drains)',
    });
    expect(bmcOnly.mixedAuthoritiesDetected).toBe(false);
    expect(bmcOnly.authorityIds).toEqual(['MH-BMC']);
    expect(bmcOnly.items.length).toBeGreaterThan(0);

    const metrics = computeSummaryMetrics(bmcOnly.allFiltered);
    expect(metrics.total).toBe(bmcOnly.totalCount);
    expect(metrics.rankableCount).toBe(3);

    const empty = filterIndexRecords(all, { query: 'zzznonexistentcatchment999' });
    expect(empty.totalCount).toBe(0);
    expect(empty.items).toEqual([]);
  });

  it('places unranked insufficient-data records after ranked items when sorting priority_desc', () => {
    const all = buildAssetAndCatchmentIndex({ referenceDate: DEFAULT_REFERENCE_DATE });
    const sorted = filterIndexRecords(all, { sortBy: 'priority_desc', pageSize: 50 });
    const firstUnranked = sorted.allFiltered.findIndex((r) => !r.priority.rankable);
    expect(firstUnranked).toBeGreaterThan(0);
    expect(sorted.allFiltered.slice(firstUnranked).every((r) => !r.priority.rankable)).toBe(true);
  });

  it('compares superseded v1 and active v2 notices side by side', () => {
    const v1 = SOURCE_DOCUMENTS.find((d) => d.documentId === 'doc-bmc-swd-2026-v1');
    const v2 = SOURCE_DOCUMENTS.find((d) => d.documentId === 'doc-bmc-swd-2026-v2');
    const diff = compareDocumentVersions(v1, v2);
    expect(diff.comparable).toBe(true);
    expect(diff.sameAuthority).toBe(true);
    expect(diff.changedFields).toContain('lifecycleState');
    expect(diff.changedFields).toContain('effectiveDate');
    expect(diff.addedProvisions.length).toBeGreaterThan(0);
    expect(diff.removedProvisions.length).toBeGreaterThan(0);

    const cross = compareDocumentVersions(
      v2,
      SOURCE_DOCUMENTS.find((d) => d.documentId === 'doc-mcd-handoff-2026-v1'),
    );
    expect(cross.sameAuthority).toBe(false);
  });
});

describe('workflow transitions, privacy redaction, and CSV safety (#5794)', () => {
  it('redacts sensitive identifiers, blocks unsafe URLs, and neutralizes CSV formulas', () => {
    const raw =
      'Name: Rajesh Kumar Aadhaar 1234 5678 9012 PAN ABCDE1234F phone 9876543210 email test@example.com otp: 4821 gps 19.1234, 72.8765';
    const res = redactSensitiveText(raw);
    expect(res.sanitized).not.toContain('1234 5678 9012');
    expect(res.sanitized).not.toContain('ABCDE1234F');
    expect(res.sanitized).not.toContain('9876543210');
    expect(res.sanitized).not.toContain('test@example.com');
    expect(res.sanitized).not.toContain('Rajesh Kumar');
    expect(res.sanitized).not.toContain('19.1234');
    expect(res.redactions).toContain('aadhaar');
    expect(res.redactions).toContain('pan');
    expect(res.redactions).toContain('phone');
    expect(res.redactions).toContain('email');

    expect(containsSensitiveIdentifier('9876543210')).toBe(true);
    expect(containsSensitiveIdentifier('BMC-SWD-KW-TRK-01')).toBe(false);

    expect(getSafeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(getSafeHttpsUrl('http://portal.mcgm.gov.in/', { officialOnly: true })).toBe('');
    expect(getSafeHttpsUrl('https://evil.example.com/', { officialOnly: true })).toBe('');
    expect(getSafeHttpsUrl('https://portal.mcgm.gov.in/', { officialOnly: true })).toBe(
      'https://portal.mcgm.gov.in/',
    );

    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');

    const csv = buildIndexCsv([
      {
        recordId: 'R1',
        assetCode: '=SUM(A1:A2)',
        title: 'Test drain',
        recordLayer: 'asset',
        authorityId: 'MH-BMC',
        jurisdictionKey: 'MH/Mumbai/BMC',
        ward: 'K-West',
        assetType: 'box_culvert',
        networkType: 'stormwater_only',
        freshness: { status: 'verified' },
        priority: { tier: 'insufficient_data', rankable: false, missingInputs: ['siltationRatioPct'] },
        lengthMeters: null,
        desiltingBudgetInrLakhs: null,
        publicationDate: null,
        lastVerifiedAt: '2026-12-20',
        officialUrl: 'https://portal.mcgm.gov.in/',
      },
    ]);
    expect(csv).toContain('"\'=SUM(A1:A2)"');
    expect(csv).toContain('"UNAVAILABLE"');
  });

  it('validates draft steps, creates local packets with PII redaction, and enforces transitions', () => {
    expect(validateDraftStep(createEmptyDraft(), 1).valid).toBe(false);
    expect(
      validateDraftStep({ ...createEmptyDraft(), assetCode: '9876543210' }, 2).valid,
    ).toBe(false);

    const draft = {
      ...createEmptyDraft(),
      stateCode: 'MH',
      district: 'Mumbai',
      municipality: 'BMC (Storm Water Drains)',
      catchmentId: 'cat-bmc-k-west',
      assetCode: 'BMC-SWD-KW-TRK-01',
      linkedDocumentIds: ['doc-bmc-swd-2026-v2'],
      observedDate: '2026-12-28',
      notes: 'Standing water near culvert. Contact phone 9876543210',
    };
    const created = createPrioritizationPacketFromDraft(draft, {
      referenceDate: DEFAULT_REFERENCE_DATE,
    });
    expect(created.ok).toBe(true);
    expect(created.packet.transmittedToGovernment).toBe(false);
    expect(created.packet.notes).not.toContain('9876543210');
    expect(created.packet.prioritySnapshot.rankable).toBe(false);
    expect(created.packet.auditEvents).toHaveLength(1);
    expect(validateAuditEvent(created.packet.auditEvents[0]).valid).toBe(true);

    const txt = buildCitizenPacketText(created.packet);
    expect(txt).toContain('NOT submitted to any authority');
    const json = JSON.parse(buildCitizenPacketJson(created.packet));
    expect(json.transmittedToGovernment).toBe(false);

    const illegal = transitionPacketStatus(
      created.packet,
      PACKET_STATUSES.AWAITING_AUTHORITY_RESPONSE,
    );
    expect(illegal.ok).toBe(false);

    const ready = transitionPacketStatus(
      created.packet,
      PACKET_STATUSES.READY_FOR_OFFICIAL_CHANNEL,
      { note: 'Checked official link' },
    );
    expect(ready.ok).toBe(true);
    expect(ready.packet.auditEvents).toHaveLength(2);
    expect(ready.packet.auditEvents[1].fromStatus).toBe(PACKET_STATUSES.LOCAL_VALIDATED);
    expect(ready.packet.auditEvents[1].toStatus).toBe(PACKET_STATUSES.READY_FOR_OFFICIAL_CHANNEL);
  });
});

describe('admin review gating, duplicate detection, and storage recovery (#5794)', () => {
  beforeEach(() => {
    clearWorkspaceState();
    setCurrentActor(null);
  });

  afterEach(() => {
    clearWorkspaceState();
    setCurrentActor(null);
  });

  it('detects duplicates and blocks non-admin review decisions', () => {
    const all = buildAssetAndCatchmentIndex({ referenceDate: DEFAULT_REFERENCE_DATE });
    const created = createPublicInfoSubmission(
      {
        stateCode: 'MH',
        district: 'Mumbai',
        assetCode: 'BMC-SWD-KW-TRK-01',
        title: 'Updated BMC Trunk Nalla Pre-Monsoon Schedule',
        summary: 'Official circular revised desilting completion window for Ward K-West.',
        officialUrl: 'https://portal.mcgm.gov.in/',
      },
      { catalogRecords: all, existingSubmissions: [] },
    );
    expect(created.ok).toBe(true);
    expect(created.submission.duplicateMatches.length).toBeGreaterThan(0);

    const badUrl = createPublicInfoSubmission({
      stateCode: 'MH',
      district: 'Mumbai',
      title: 'Unofficial mirror update title',
      summary: 'Attempt with non-government domain should fail cleanly.',
      officialUrl: 'https://example.org/stormwater',
    });
    expect(badUrl.ok).toBe(false);

    const guestAttempt = reviewPublicInfoSubmission(created.submission, {
      actor: null,
      decision: ADMIN_SUBMISSION_STATUSES.APPROVED_FOR_CATALOG_PR,
    });
    expect(guestAttempt.ok).toBe(false);

    const citizenAttempt = reviewPublicInfoSubmission(created.submission, {
      actor: { id: 'u1', role: 'citizen' },
      decision: ADMIN_SUBMISSION_STATUSES.APPROVED_FOR_CATALOG_PR,
    });
    expect(citizenAttempt.ok).toBe(false);

    const adminApprove = reviewPublicInfoSubmission(created.submission, {
      actor: { id: 'a1', role: 'admin' },
      decision: ADMIN_SUBMISSION_STATUSES.APPROVED_FOR_CATALOG_PR,
      note: 'Verified official PDF',
    });
    expect(adminApprove.ok).toBe(true);
    expect(adminApprove.submission.prDraftNote).toContain('PR Draft Note');
    expect(validateAuditEvent(adminApprove.auditEvent).valid).toBe(true);
  });

  it('persists drafts, handles session-only mode, recovers from corrupt JSON, and purges cleanly', () => {
    const saved = saveWorkspaceState({
      draft: { ...createEmptyDraft(), stateCode: 'MH', notes: 'Call 9876543210' },
      savedPackets: [],
      publicSubmissions: [],
      adminAuditEvents: [],
    });
    expect(saved.saved).toBe(true);
    expect(hasRecoverableDraft(saved.state.draft)).toBe(true);
    expect(saved.state.draft.notes).not.toContain('9876543210');

    const loaded = loadWorkspaceState();
    expect(loaded.state.draft.stateCode).toBe('MH');
    expect(loaded.recovered).toBe(false);

    const sessionSaved = saveWorkspaceState(
      { ...loaded.state, draft: { ...loaded.state.draft, stateCode: 'DL' } },
      { sessionOnly: true },
    );
    expect(sessionSaved.mode).toBe('session');
    expect(loadWorkspaceState({ sessionOnly: true }).state.draft.stateCode).toBe('DL');

    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    const recovered = loadWorkspaceState();
    expect(recovered.recovered).toBe(true);
    expect(recovered.state.lastRecoveredFromCorrupt).toBe(true);

    const cleared = clearWorkspaceState();
    expect(hasRecoverableDraft(cleared.draft)).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
