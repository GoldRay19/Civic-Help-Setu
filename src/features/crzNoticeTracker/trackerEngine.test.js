import { describe, expect, it } from 'vitest';
import { SAMPLE_CRZ_NOTICES } from './catalog';
import { protectContributorIdentity, redactSensitiveText, sanitizeOfficialUrl } from './privacy';
import { clearNoticeWorkspaceState, loadNoticeWorkspaceState, saveNoticeWorkspaceState } from './storage';
import { CRZ_LANGUAGES, getCrzCopy } from './translations';
import {
  addEvidenceIndexItem,
  buildRedactedCommentPacket,
  createDraftVersion,
  detectDuplicateProjectNames,
  evaluateVerificationFreshness,
  isDraftStaleAgainstNotice,
  organizeConcernsByDomain,
  resolveNoticeState,
  validateConcernEntry,
} from './trackerEngine';

describe('crzNoticeTracker engine (#5476)', () => {
  const mirkarwada1 = SAMPLE_CRZ_NOTICES.find((n) => n.id === 'crz-ratnagiri-jetty-p1');
  const mirkarwada2 = SAMPLE_CRZ_NOTICES.find((n) => n.id === 'crz-ratnagiri-jetty-p2');
  const vypeen = SAMPLE_CRZ_NOTICES.find((n) => n.id === 'crz-ernakulam-mangrove-walkway');

  it('labels every built-in docket as synthetic fixture data', () => {
    expect(SAMPLE_CRZ_NOTICES.length).toBeGreaterThan(0);
    expect(SAMPLE_CRZ_NOTICES.every((notice) => notice.recordStatus === 'synthetic_fixture')).toBe(true);
  });

  it('tracks amended notices, corrigenda, and stale draft detection after notice changes', () => {
    const resolved = resolveNoticeState(mirkarwada1, '2026-12-20');
    expect(resolved.amendmentSummary.hasAmendments).toBe(true);
    expect(resolved.amendmentSummary.corrigendumCount).toBe(1);
    const amendedDoc = resolved.documents.find((d) => d.id === 'doc-mirkarwada-notice-v1');
    expect(amendedDoc.status).toBe('amended');
    expect(amendedDoc.amendedDate).toBe('2026-10-14');

    const draftRes = createDraftVersion([], { summary: 'Protect Plot 112/B boat mooring.' }, resolved);
    expect(draftRes.ok).toBe(true);
    expect(isDraftStaleAgainstNotice(draftRes.latestVersion, resolved)).toBe(false);

    const mutatedNotice = resolveNoticeState({
      ...mirkarwada1,
      events: [
        ...mirkarwada1.events,
        {
          id: 'evt-rat-corrigendum-2',
          type: 'corrigendum',
          date: '2026-11-10',
          title: 'Second corrigendum',
          sourceRef: 'SPCB/CRZ/2026/418-D',
        },
      ],
    });
    expect(isDraftStaleAgainstNotice(draftRes.latestVersion, mutatedNotice)).toBe(true);
  });

  it('tracks deadline extensions and updates effective deadline and deadline source', () => {
    const resolved1 = resolveNoticeState(mirkarwada1);
    expect(resolved1.commentWindowResolved.originalDeadline).toBe('2026-10-31');
    expect(resolved1.commentWindowResolved.effectiveDeadline).toBe('2026-11-25');
    expect(resolved1.commentWindowResolved.wasExtended).toBe(true);
    expect(resolved1.commentWindowResolved.deadlineSource).toContain('SPCB/CRZ/2026/418-C');

    const resolvedVypeen = resolveNoticeState(vypeen);
    expect(resolvedVypeen.commentWindowResolved.originalDeadline).toBe('2026-12-10');
    expect(resolvedVypeen.commentWindowResolved.effectiveDeadline).toBe('2026-12-30');
    expect(resolvedVypeen.commentWindowResolved.wasExtended).toBe(true);
  });

  it('supports multiple hearing locations and preserves rescheduled venue history', () => {
    const resolved1 = resolveNoticeState(mirkarwada1);
    expect(resolved1.hasMultipleHearingLocations).toBe(true);
    expect(resolved1.activeHearings).toHaveLength(2);
    expect(resolved1.rescheduledHearings).toHaveLength(1);
    expect(resolved1.rescheduledHearings[0].scheduledDate).toBe('2026-11-05');

    const resolvedVypeen = resolveNoticeState(vypeen);
    expect(resolvedVypeen.hasMultipleHearingLocations).toBe(true);
    expect(resolvedVypeen.activeHearings.map((h) => h.locationName)).toEqual([
      'Njarakkal Grama Panchayat Community Hall',
      'Kuzhuppilly Coastal Upper Primary School Hall',
    ]);
  });

  it('tracks document replacement lineage and warns if a concern links a replaced document', () => {
    const resolved = resolveNoticeState(mirkarwada1);
    const oldDoc = resolved.documents.find((d) => d.id === 'doc-mirkarwada-eia-v1');
    const newDoc = resolved.documents.find((d) => d.id === 'doc-mirkarwada-eia-v2');

    expect(oldDoc.status).toBe('replaced');
    expect(oldDoc.replacedByTitle).toBe(newDoc.title);
    expect(newDoc.replacesTitle).toBe(oldDoc.title);

    const concernCheck = validateConcernEntry(
      {
        domain: 'ecology',
        observation: 'Mangrove creek buffer missing on sheet.',
        requestedAction: 'Verify 50m mangrove buffer boundary.',
        linkedDocumentId: oldDoc.id,
      },
      resolved.documents,
    );
    expect(concernCheck.ok).toBe(true);
    expect(concernCheck.warning).toContain('was replaced');
  });

  it('detects duplicate project names and keeps them strictly separate by docket and id', () => {
    const duplicates = detectDuplicateProjectNames(SAMPLE_CRZ_NOTICES);
    expect(duplicates.get(mirkarwada1.id)).toHaveLength(1);
    expect(duplicates.get(mirkarwada1.id)[0].docketNumber).toBe(mirkarwada2.docketNumber);
    expect(duplicates.get(mirkarwada2.id)).toHaveLength(1);
    expect(duplicates.get(vypeen.id)).toHaveLength(0);

    const r1 = resolveNoticeState(mirkarwada1);
    const r2 = resolveNoticeState(mirkarwada2);
    expect(r1.docketNumber).not.toBe(r2.docketNumber);
    expect(r1.nonInference.hasFinalDecisionRecord).toBe(false);
    expect(r2.nonInference.hasFinalDecisionRecord).toBe(true);
  });

  it('distinguishes draft notifications, project documents, final decisions, and public comments without inferring legal status', () => {
    const r1 = resolveNoticeState(mirkarwada1);
    expect(r1.categoryCounts).toEqual({
      draft_notification: 1,
      project_document: 2,
      final_decision: 0,
      public_comment: 1,
    });
    expect(r1.nonInference.approvalStatus).toBe('undetermined_from_single_notice');
    expect(r1.nonInference.legalStatus).toBe('not_established');

    const r2 = resolveNoticeState(mirkarwada2);
    expect(r2.categoryCounts.final_decision).toBe(1);
    // Even when a final_decision record exists in one docket, never infer overall approval/legal status.
    expect(r2.nonInference.approvalStatus).toBe('undetermined_from_single_notice');
    expect(r2.nonInference.legalStatus).toBe('not_established');
  });

  it('organizes concerns across all 5 domains and blocks unsupported legal claims', () => {
    const resolved = resolveNoticeState(mirkarwada1);
    const bad = validateConcernEntry(
      {
        domain: 'safety',
        observation: 'The project is approved and proven illegal by this notice.',
        requestedAction: 'Cancel clearance.',
      },
      resolved.documents,
    );
    expect(bad.ok).toBe(false);

    const domains = ['access', 'livelihood', 'ecology', 'safety', 'public_infrastructure'];
    const entries = domains.map((domain, idx) =>
      validateConcernEntry(
        {
          domain,
          observation: `Factual coastal observation ${idx + 1}`,
          requestedAction: `Verify against CZMP sheet ${idx + 1}`,
          linkedDocumentId: 'doc-mirkarwada-eia-v2',
        },
        resolved.documents,
      ).normalized,
    );
    const grouped = organizeConcernsByDomain(entries);
    for (const domain of domains) {
      expect(grouped[domain]).toHaveLength(1);
    }
  });

  it('protects contributor identities, keeps private drafts private, and redacts PII from exports', () => {
    const resolved = resolveNoticeState(mirkarwada1);
    const ev1 = addEvidenceIndexItem([], {
      title: 'Private fisherfolk GPS note',
      domain: 'livelihood',
      pageOrSheetRef: 'Notebook p. 3',
      privacyLevel: 'private',
    });
    const ev2 = addEvidenceIndexItem(ev1.index, {
      title: 'CZMP Sheet MH-41 overlap call +91 9876543210',
      domain: 'access',
      pageOrSheetRef: 'Sheet MH-41, p. 12',
      linkedDocumentId: 'doc-mirkarwada-eia-v2',
      verificationStatus: 'cross_checked_with_notice',
      privacyLevel: 'redacted_for_hearing',
    });
    expect(ev2.ok).toBe(true);

    const draftRes = createDraftVersion(
      [],
      {
        label: 'v1 hearing notes',
        summary: 'Contact citizen@example.org or Aadhaar 1234 5678 9012 for Plot 112/B access.',
        requestedAction: 'Preserve landing path.',
        privateNotes: 'Secret personal phone +91 9876543210 and house location.',
        collectiveLabel: 'Mirkarwada Fisherfolk Union',
        privacyMode: 'private',
      },
      resolved,
    );
    expect(draftRes.ok).toBe(true);

    const packet = buildRedactedCommentPacket(resolved, draftRes.latestVersion, ev2.index, {
      includeCollectiveLabel: false,
    });
    expect(packet.jsonPayload.contributor).toBe('Anonymous / Identity Protected');
    expect(packet.jsonPayload.notice.recordStatus).toBe('synthetic_fixture');
    expect(packet.textOutput).toContain('SYNTHETIC FIXTURE DATA — NOT AN ACTUAL PUBLIC NOTICE OR HEARING RECORD');
    expect(packet.jsonPayload.privateNotesExcluded).toBe(true);
    expect(packet.textOutput).not.toContain('Secret personal phone');
    expect(packet.textOutput).not.toContain('citizen@example.org');
    expect(packet.textOutput).not.toContain('1234 5678 9012');
    expect(packet.textOutput).not.toContain('9876543210');
    // Private evidence excluded, hearing-ready evidence included (redacted)
    expect(packet.jsonPayload.evidenceIndex).toHaveLength(1);
    expect(packet.jsonPayload.evidenceIndex[0].title).toContain('XXXXXX10');

    const redacted = redactSensitiveText('PAN ABCDE1234F email user@test.example');
    expect(redacted.redactionCount).toBe(2);
    expect(protectContributorIdentity(draftRes.latestVersion).contributor).toBe(
      'Anonymous / Identity Protected',
    );
  });

  it('sanitizes official URLs and computes verification freshness accurately', () => {
    expect(sanitizeOfficialUrl('https://czma-maharashtra.gov.example/doc.pdf').valid).toBe(true);
    expect(sanitizeOfficialUrl('http://insecure.gov.example/doc.pdf').status).toBe('insecure_http');
    expect(sanitizeOfficialUrl('javascript:alert(1)').status).toBe('invalid_url');
    expect(sanitizeOfficialUrl('https://user:pass@example.com/').status).toBe('invalid_url');

    expect(evaluateVerificationFreshness('2026-12-20T09:30:00Z', '2026-12-20')).toBe('fresh');
    expect(evaluateVerificationFreshness('2026-11-20T09:30:00Z', '2026-12-20')).toBe('aging');
    expect(evaluateVerificationFreshness('2026-09-01T09:30:00Z', '2026-12-20')).toBe('stale');
    expect(evaluateVerificationFreshness(null)).toBe('unknown');
  });

  it('persists private drafts per notice id in memory fallback and provides all 4 multilingual summaries', () => {
    saveNoticeWorkspaceState(mirkarwada1.id, { marker: 'docket-1-only' });
    expect(loadNoticeWorkspaceState(mirkarwada1.id).state).toEqual({ marker: 'docket-1-only' });
    expect(loadNoticeWorkspaceState(mirkarwada2.id).state).toBeNull();
    clearNoticeWorkspaceState(mirkarwada1.id);
    expect(loadNoticeWorkspaceState(mirkarwada1.id).state).toBeNull();

    for (const lang of CRZ_LANGUAGES) {
      const copy = getCrzCopy(lang.code);
      expect(copy.title).toBeTruthy();
      expect(copy.fixtureNoticeTitle).toBeTruthy();
      expect(copy.fixtureNoticeBody).toMatch(/example|उदाहरण|নমুনা|மாதிரி/i);
      expect(copy.storageNotice).toBeTruthy();
      expect(copy.nonInferenceBody).toBeTruthy();
      expect(mirkarwada1.plainSummary[lang.code]).toBeTruthy();
    }
  });
});
