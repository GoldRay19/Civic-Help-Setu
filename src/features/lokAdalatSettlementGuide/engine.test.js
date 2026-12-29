import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  buildPostAwardChecklist,
  estimatePostAwardMilestones,
  evaluateSourceStatus,
  filterSources,
  resolveLokAdalatPathway,
  summarizeSourceHealth,
} from './engine.js';

describe('lokAdalatSettlementGuide engine', () => {
  it('routes central, state, district, Permanent Lok Adalat, and local_body tiers accurately', () => {
    const central = resolveLokAdalatPathway({ tierId: 'central', jurisdictionId: 'maharashtra' });
    expect(central.competentAuthority).toContain('NALSA');
    expect(central.primarySource.sourceUrl).toBe('https://nalsa.gov.in/');

    const state = resolveLokAdalatPathway({ tierId: 'state', jurisdictionId: 'maharashtra' });
    expect(state.competentAuthority).toContain('MSLSA');
    expect(state.competentAuthority).toContain('High Court Legal Services Committee');

    const district = resolveLokAdalatPathway({ tierId: 'district', jurisdictionId: 'karnataka' });
    expect(district.competentAuthority).toContain('DLSA');

    const pla = resolveLokAdalatPathway({
      tierId: 'district',
      pathwayId: 'permanent_lok_adalat',
      matterCategoryId: 'public_utility',
      jurisdictionId: 'karnataka',
    });
    expect(pla.competentAuthority).toContain('Permanent Lok Adalat');
    expect(pla.warnings.some((w) => w.includes('NOT a notified Public Utility Service'))).toBe(false);

    const local = resolveLokAdalatPathway({ tierId: 'local_body', jurisdictionId: 'tamil_nadu' });
    expect(local.competentAuthority).toContain('TLSC');
    expect(local.warnings.some((w) => w.includes('offline'))).toBe(true);
  });

  it('flags non-compoundable criminal offences as statutorily barred', () => {
    const result = resolveLokAdalatPathway({
      matterCategoryId: 'non_compoundable_criminal',
      pathwayId: 'pending_case',
      tierId: 'district',
    });
    expect(result.isStatutorilyBarred).toBe(true);
    expect(result.canProceedInLokAdalat).toBe(false);
    expect(result.warnings[0]).toContain('STATUTORY BAR');
    expect(result.warnings[0]).toContain('19(5)');
  });

  it('warns when a non-utility matter is selected for Permanent Lok Adalat', () => {
    const result = resolveLokAdalatPathway({
      tierId: 'district',
      pathwayId: 'permanent_lok_adalat',
      matterCategoryId: 'mact',
    });
    expect(result.canProceedInLokAdalat).toBe(true);
    expect(result.warnings.some((w) => w.includes('NOT a notified Public Utility Service'))).toBe(true);
  });

  it('auto-promotes verified records older than 180 days to OUTDATED', () => {
    const delhiSource = OFFICIAL_SOURCES.find((s) => s.id === 'dslsa-directory-outdated');
    const status = evaluateSourceStatus(delhiSource, '2026-12-28');
    expect(status.effectiveState).toBe('outdated');
    expect(status.badgeCode).toBe('[OUTDATED]');
    expect(status.isStale).toBe(true);

    const nalsa = OFFICIAL_SOURCES.find((s) => s.id === 'nalsa-portal');
    const fresh = evaluateSourceStatus(nalsa, '2026-12-28');
    expect(fresh.effectiveState).toBe('verified');
    expect(fresh.badgeCode).toBe('[VERIFIED]');
  });

  it('surfaces conflicting, incomplete, and outdated jurisdiction warnings transparently', () => {
    const delhi = resolveLokAdalatPathway({ jurisdictionId: 'delhi', tierId: 'state' });
    expect(delhi.warnings.some((w) => w.includes('[OUTDATED]'))).toBe(true);

    const up = resolveLokAdalatPathway({ jurisdictionId: 'uttar_pradesh', tierId: 'district' });
    expect(up.warnings.some((w) => w.includes('[CONFLICT]'))).toBe(true);

    const other = resolveLokAdalatPathway({ jurisdictionId: 'other_state_ut', tierId: 'state' });
    expect(other.warnings.some((w) => w.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('adapts document and post-award checklists properly', () => {
    const utilityDocs = buildDocumentChecklist({
      pathwayId: 'permanent_lok_adalat',
      matterCategoryId: 'public_utility',
      checkedDocIds: ['photo_id'],
    });
    expect(utilityDocs.items.some((i) => i.id === 'utility_bills_grievance')).toBe(true);
    expect(utilityDocs.items.some((i) => i.id === 'court_pleadings')).toBe(false);
    expect(utilityDocs.checkedCount).toBe(1);

    const niDocs = buildDocumentChecklist({
      pathwayId: 'pending_case',
      matterCategoryId: 'ni_138',
    });
    expect(niDocs.items.some((i) => i.id === 'ni138_cheque_notice')).toBe(true);
    expect(niDocs.items.some((i) => i.id === 'court_pleadings')).toBe(true);

    const postAward = buildPostAwardChecklist(['verify_award_details', 'certified_copy_obtained']);
    expect(postAward.checkedCount).toBe(2);
    expect(postAward.totalCount).toBeGreaterThanOrEqual(6);
  });

  it('computes non-binding post-award milestones and validates dates', () => {
    expect(estimatePostAwardMilestones('').status).toBe('empty');
    expect(estimatePostAwardMilestones('2026-02-30').status).toBe('invalid');
    expect(estimatePostAwardMilestones('2029-01-01', '2026-12-28').status).toBe('invalid');

    const ready = estimatePostAwardMilestones('2026-12-01', '2026-12-28');
    expect(ready.status).toBe('ready');
    expect(ready.milestones).toHaveLength(3);
    expect(ready.milestones[0].suggestedDate).toBe('2026-12-04');
    expect(ready.milestones[1].suggestedDate).toBe('2026-12-15');
    expect(ready.milestones[2].suggestedDate).toBe('2026-12-31');
    expect(ready.nonBindingNotice).toContain('non-binding');
  });

  it('filters sources accurately and summarizes health counts', () => {
    const health = summarizeSourceHealth('2026-12-28');
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.demoCount).toBeGreaterThanOrEqual(2);

    const noDemo = filterSources({ includeDemo: false });
    expect(noDemo.every((s) => s.dataKind === 'official_reference')).toBe(true);

    const empty = filterSources({ search: 'nonexistent-xyz-token-999' });
    expect(empty).toHaveLength(0);
  });

  it('redacts sensitive values inside text and JSON exports', () => {
    const routing = resolveLokAdalatPathway({ jurisdictionId: 'maharashtra', tierId: 'district' });
    const docChecklist = buildDocumentChecklist({ pathwayId: 'pending_case', matterCategoryId: 'mact' });
    const postAwardChecklist = buildPostAwardChecklist();
    const sensitiveNote = 'Aadhaar 1234 5678 9012, Phone 9876543210, Case No: MACT/2026/45, IFSC SBIN0001234';

    const txt = buildExportText({
      routing,
      docChecklist,
      postAwardChecklist,
      notes: sensitiveNote,
      authorityNote: 'Email test@example.org',
    });
    expect(txt).not.toContain('1234 5678 9012');
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('MACT/2026/45');
    expect(txt).not.toContain('SBIN0001234');
    expect(txt).not.toContain('test@example.org');

    const json = JSON.parse(
      buildExportJson({
        routing,
        docChecklist,
        postAwardChecklist,
        notes: sensitiveNote,
        authorityNote: 'Name: Ravi Kumar',
      })
    );
    expect(json.generatedLocally).toBe(true);
    expect(json.redactedFields).toContain('notes');
    expect(json.localNotes.notes).not.toContain('1234 5678 9012');
    expect(json.localNotes.authorityNote).not.toContain('Ravi Kumar');
  });

  it('generates local unsent correction drafts only when valid and PII-free', () => {
    const valid = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Pune District, Maharashtra',
      sourceUrl: 'https://legalservices.maharashtra.gov.in/',
      summary: 'Updated district Lok Adalat notice link moved to the new portal section.',
    });
    expect(valid.valid).toBe(true);
    expect(valid.draft.submittedExternally).toBe(false);

    const invalidPii = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Delhi',
      summary: 'Please contact me at 9876543210 regarding this broken portal URL.',
    });
    expect(invalidPii.valid).toBe(false);
    expect(invalidPii.errors[0]).not.toContain('9876543210');
  });
});
