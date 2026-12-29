import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  appendRevisionEntry,
  buildCorrectionReportDraft,
  buildDocumentOrganiserSlots,
  buildExportJson,
  buildExportText,
  computeStageProgress,
  createAmbiguityItem,
  createCustomDocumentSlot,
  evaluateSourceStatus,
  filterSources,
  resolveAuthorityContext,
  summarizeSourceHealth,
  updateAmbiguityResolution,
} from './engine.js';

describe('legalAidApplicationOrganiser engine', () => {
  it('routes central, state, district, and local_body tiers and flags urgent matters', () => {
    const central = resolveAuthorityContext({ tierId: 'central', jurisdictionId: 'maharashtra' });
    expect(central.competentAuthority).toContain('NALSA');
    expect(central.primarySource.sourceUrl).toBe('https://legalservices.maharashtra.gov.in/');

    const state = resolveAuthorityContext({ tierId: 'state', jurisdictionId: 'karnataka' });
    expect(state.competentAuthority).toContain('KSLSA');

    const local = resolveAuthorityContext({ tierId: 'local_body', jurisdictionId: 'tamil_nadu' });
    expect(local.competentAuthority).toContain('Taluk Legal Services Committee');
    expect(local.warnings.some((w) => w.includes('offline'))).toBe(true);

    const urgent = resolveAuthorityContext({ matterTypeId: 'criminal_defence_bail' });
    expect(urgent.warnings.some((w) => w.includes('Urgent matter type'))).toBe(true);
  });

  it('auto-promotes verified records older than 180 days to OUTDATED and surfaces uncertainty', () => {
    const delhiSource = OFFICIAL_SOURCES.find((s) => s.id === 'dslsa-outdated');
    const delhiStatus = evaluateSourceStatus(delhiSource, '2026-12-29');
    expect(delhiStatus.effectiveState).toBe('outdated');
    expect(delhiStatus.badgeCode).toBe('[OUTDATED]');
    expect(delhiStatus.isStale).toBe(true);

    const delhiCtx = resolveAuthorityContext({ jurisdictionId: 'delhi' });
    expect(delhiCtx.warnings.some((w) => w.includes('[OUTDATED]'))).toBe(true);

    const upCtx = resolveAuthorityContext({ jurisdictionId: 'uttar_pradesh' });
    expect(upCtx.warnings.some((w) => w.includes('[CONFLICT]'))).toBe(true);

    const otherCtx = resolveAuthorityContext({ jurisdictionId: 'other_state' });
    expect(otherCtx.warnings.some((w) => w.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('builds metadata-only document organiser slots and computes readiness accurately', () => {
    const built = buildDocumentOrganiserSlots({
      categoryId: 'general_income',
      matterTypeId: 'appeal_revision',
      slotStates: {
        'slot-id-note': { status: 'gathered', offlineLocation: 'Blue folder' },
        'slot-matter-summary': { status: 'gathered' },
        'slot-income-affidavit': { status: 'mismatch_flagged', note: 'Spelling differs' },
        'slot-certified-order': { status: 'certified_copy_needed' },
      },
      customSlots: [
        { id: 'custom-slot-1', title: 'Postal dispatch slip note', category: 'Evidence', mandatory: false },
      ],
    });

    expect(built.slots.some((s) => s.id === 'slot-income-affidavit')).toBe(true);
    expect(built.slots.some((s) => s.id === 'slot-certified-order')).toBe(true);
    expect(built.slots.some((s) => s.id === 'custom-slot-1')).toBe(true);
    expect(built.stats.mandatoryReady).toBe(2);
    expect(built.stats.mandatoryTotal).toBe(4);
    expect(built.stats.mismatchCount).toBe(1);
    expect(built.stats.certifiedCopyCount).toBe(1);
    expect(built.stats.readinessScore).toBe(50);
    expect(built.stats.readinessBand).toBe('needs_triage');
  });

  it('blocks file uploads, credentials, and sensitive data when adding custom document slots', () => {
    const blockedUpload = createCustomDocumentSlot({
      title: 'Court notice note',
      file: 'secret.pdf',
      password: 'Password123!',
    });
    expect(blockedUpload.ok).toBe(false);
    expect(blockedUpload.errors[0]).toContain('File uploads and credentials are blocked');

    const blockedPii = createCustomDocumentSlot({
      title: 'ID note 2345 6789 0123',
      note: 'Phone +91 9876543210',
    });
    expect(blockedPii.ok).toBe(false);
    expect(blockedPii.errors[0]).not.toContain('2345 6789 0123');

    const ok = createCustomDocumentSlot(
      { title: 'Land tax receipt summary', category: 'Evidence', mandatory: true },
      ['custom-slot-1']
    );
    expect(ok.ok).toBe(true);
    expect(ok.slot.id).toBe('custom-slot-2');
  });

  it('enforces role guard for reviewer ambiguity triage and never sets official decision effect', () => {
    const created = createAmbiguityItem({
      category: 'document_name_mismatch',
      severity: 'high',
      summary: 'Middle initial differs between notice and income affidavit.',
      raisedByRole: 'applicant',
    });
    expect(created.ok).toBe(true);
    expect(created.item.officialDecisionEffect).toBe('none');

    const applicantAttempt = updateAmbiguityResolution(created.item, {
      resolutionState: 'resolved_informational',
      reviewerNote: 'Looks fine.',
      reviewerRoleId: 'applicant',
    });
    expect(applicantAttempt.ok).toBe(false);
    expect(applicantAttempt.errors[0]).toContain('cannot record reviewer triage resolutions');

    const reviewerSuccess = updateAmbiguityResolution(created.item, {
      resolutionState: 'needs_authority_confirmation',
      reviewerNote: 'Verify affidavit spelling practice at DLSA Front Office.',
      reviewerRoleId: 'reviewer',
    });
    expect(reviewerSuccess.ok).toBe(true);
    expect(reviewerSuccess.item.resolutionState).toBe('needs_authority_confirmation');
    expect(reviewerSuccess.item.officialDecisionEffect).toBe('none');

    const sensitiveNote = updateAmbiguityResolution(created.item, {
      resolutionState: 'resolved_informational',
      reviewerNote: 'Call applicant on 9876543210',
      reviewerRoleId: 'reviewer',
    });
    expect(sensitiveNote.ok).toBe(false);
    expect(sensitiveNote.errors[0]).not.toContain('9876543210');
  });

  it('appends redacted revision entries and tracks workflow stage progress', () => {
    const log1 = appendRevisionEntry([], {
      authorRoleId: 'applicant',
      changeType: 'slot_update',
      summary: 'Updated slot note for phone +91 9876543210',
    });
    expect(log1).toHaveLength(1);
    expect(log1[0].version).toBe('local-r1');
    expect(log1[0].summary).not.toContain('9876543210');

    const progress = computeStageProgress({
      activeStageId: 'stage-organiser',
      readinessStats: { mismatchCount: 1, readinessScore: 50 },
      ambiguityItems: [{ severity: 'high', resolutionState: 'open' }],
      consentGiven: false,
    });
    expect(progress.find((s) => s.id === 'stage-organiser').status).toBe('needs_attention');
    expect(progress.find((s) => s.id === 'stage-ambiguity').status).toBe('needs_attention');
    expect(progress.find((s) => s.id === 'stage-hygiene').status).toBe('complete');
  });

  it('filters sources, summarizes health, and produces redacted exports & correction drafts', () => {
    const health = summarizeSourceHealth(OFFICIAL_SOURCES, '2026-12-29');
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.demo).toBeGreaterThanOrEqual(1);

    const conflicts = filterSources(OFFICIAL_SOURCES, { state: 'conflicting' });
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].source.id).toBe('up-conflict-notice');

    const context = resolveAuthorityContext({ jurisdictionId: 'maharashtra' });
    const organiser = buildDocumentOrganiserSlots({
      categoryId: 'woman_or_child',
      matterTypeId: 'family_maintenance',
    });

    const jsonText = buildExportJson({
      context,
      organiser,
      generalNotes: 'Applicant: Kavita Rao; OTP: 482910; PAN ABCDE1234F',
    });
    const parsed = JSON.parse(jsonText);
    expect(parsed.decisionStatus).toContain('INFORMATIONAL_PACKET_ONLY');
    expect(jsonText).not.toContain('Kavita Rao');
    expect(jsonText).not.toContain('482910');
    expect(jsonText).not.toContain('ABCDE1234F');

    const txt = buildExportText({
      context,
      organiser,
      generalNotes: 'Aadhaar 2345 6789 0123',
    });
    expect(txt).toContain('NOT AN OFFICIAL DECISION OR APPLICATION SUBMISSION');
    expect(txt).not.toContain('2345 6789 0123');

    const badDraft = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      sourceUrl: 'https://evil.example.com/',
      summary: 'URL changed recently and needs updating.',
    });
    expect(badDraft.ok).toBe(false);

    const goodDraft = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'NCT of Delhi',
      sourceUrl: 'https://delhi.nalsa.gov.in/directory/',
      summary: 'Directory page needs fresh verification date after circular update.',
    });
    expect(goodDraft.ok).toBe(true);
    expect(goodDraft.draft.status).toBe('LOCAL_UNSENT_DRAFT');
  });
});
