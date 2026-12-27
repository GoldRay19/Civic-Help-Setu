import { describe, expect, it, vi } from 'vitest';
import { INITIAL_AUDIT_HISTORY, INITIAL_MIGRATION_RULES } from './catalog.js';
import {
  applyPublicRuleAmendment,
  buildPrintableSummary,
  buildTransitionChecklist,
  evaluateCatalog,
  filterRules,
  loadReferenceFeed,
  submitReviewFlag,
} from './engine.js';
import { getChecklistCopy } from './i18n.js';
import { ROLES } from './schemas.js';
import { DRAFT_STORAGE_KEY, clearDraft, createEmptyDraft, loadDraft, saveDraft } from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('universityMigrationChecklist engine & storage (#6097)', () => {
  const fixedNow = new Date('2026-12-27T00:00:00Z');
  const evaluated = evaluateCatalog(INITIAL_MIGRATION_RULES, fixedNow);

  it('filters records by jurisdiction, status, source tier, and superseded history', () => {
    const activeOnly = filterRules(evaluated, { includeSuperseded: false });
    expect(activeOnly.some((r) => r.id === 'nat-cbse-migration-v1')).toBe(false);

    const withSuperseded = filterRules(evaluated, { includeSuperseded: true });
    expect(withSuperseded.some((r) => r.id === 'nat-cbse-migration-v1')).toBe(true);

    const staleOnly = filterRules(evaluated, { verificationStatus: 'stale' });
    expect(staleOnly.some((r) => r.id === 'nat-aiu-equivalence')).toBe(true);

    const municipalOnly = filterRules(evaluated, { jurisdictionLevel: 'municipal' });
    expect(municipalOnly.length).toBeGreaterThanOrEqual(1);
    expect(municipalOnly.every((r) => r.jurisdictionLevel === 'municipal')).toBe(true);

    const generalOnly = filterRules(evaluated, { sourceTier: 'general_guidance' });
    expect(generalOnly.length).toBeGreaterThanOrEqual(1);
    expect(generalOnly.every((r) => r.sourceTier === 'general_guidance')).toBe(true);
  });

  it('builds grouped required/conditional/optional checklists and progress stats', () => {
    const result = buildTransitionChecklist({
      evaluatedRecords: evaluated,
      transitionType: 'inter_state_university',
      checkedIds: ['ev-written-list', 'ev-migration-cert'],
      fromState: 'Maharashtra',
      toState: 'Tamil Nadu',
    });

    expect(result.groupedEvidence.required.length).toBeGreaterThan(0);
    expect(result.groupedEvidence.conditional.length).toBeGreaterThan(0);
    expect(result.groupedEvidence.optional.length).toBeGreaterThan(0);
    expect(result.crossState).toBe(true);
    expect(result.progress.completedCount).toBe(2);
    expect(result.progress.requiredCompletedCount).toBe(2);
  });

  it('gates public record amendments by role and catches duplicates', () => {
    const denied = applyPublicRuleAmendment({
      role: ROLES.PUBLIC_VIEWER,
      records: INITIAL_MIGRATION_RULES,
      auditHistory: INITIAL_AUDIT_HISTORY,
      candidate: INITIAL_MIGRATION_RULES[0],
      now: fixedNow,
    });
    expect(denied.ok).toBe(false);

    const duplicate = applyPublicRuleAmendment({
      role: ROLES.EDITOR,
      records: INITIAL_MIGRATION_RULES,
      auditHistory: INITIAL_AUDIT_HISTORY,
      candidate: { ...INITIAL_MIGRATION_RULES[0], id: 'new-dup-id' },
      now: fixedNow,
    });
    expect(duplicate.ok).toBe(false);
    expect(duplicate.duplicates?.length).toBeGreaterThan(0);

    const amended = applyPublicRuleAmendment({
      role: ROLES.EDITOR,
      records: INITIAL_MIGRATION_RULES,
      auditHistory: INITIAL_AUDIT_HISTORY,
      candidate: {
        ...INITIAL_MIGRATION_RULES[0],
        lastVerifiedAt: '2026-12-20',
      },
      changeSummary: 'Re-verified DigiLocker Rule 9A guidance',
      now: fixedNow,
    });
    expect(amended.ok).toBe(true);
    expect(amended.mode).toBe('amended');
    const updated = amended.records.find((r) => r.id === INITIAL_MIGRATION_RULES[0].id);
    expect(updated.versionHistory.length).toBe(INITIAL_MIGRATION_RULES[0].versionHistory.length + 1);
    expect(amended.auditHistory[0].action).toBe('amended_record');
  });

  it('separates citizen review notes from official fields and redacts PII', () => {
    const flagged = submitReviewFlag({
      role: ROLES.REVIEWER,
      records: INITIAL_MIGRATION_RULES,
      auditHistory: INITIAL_AUDIT_HISTORY,
      recordId: 'agency-sppu-migration',
      noteText: 'Check link; never include 9876543210',
      flagType: 'needs_reverification',
      now: fixedNow,
    });
    expect(flagged.ok).toBe(true);
    expect(flagged.note.wasRedacted).toBe(true);
    expect(flagged.note.layer).toBe('citizen_entered');
    const updated = flagged.records.find((r) => r.id === 'agency-sppu-migration');
    expect(updated.verificationStatus).toBe('verified');
    expect(updated.reviewerNotes[0].text).not.toContain('9876543210');
  });

  it('handles offline, error, empty, and successful reference sync states', async () => {
    const offline = await loadReferenceFeed({ isOnline: false, fallbackRecords: INITIAL_MIGRATION_RULES });
    expect(offline.status).toBe('offline');

    const failed = await loadReferenceFeed({
      isOnline: true,
      fetchImpl: vi.fn(async () => ({ ok: false, status: 503 })),
      fallbackRecords: INITIAL_MIGRATION_RULES,
    });
    expect(failed.status).toBe('error');

    const empty = await loadReferenceFeed({
      isOnline: true,
      fetchImpl: vi.fn(async () => ({ ok: true, json: async () => ({ records: [] }) })),
      fallbackRecords: [],
    });
    expect(empty.status).toBe('empty');

    const ok = await loadReferenceFeed({
      isOnline: true,
      fetchImpl: vi.fn(async () => ({ ok: true, json: async () => ({ records: [INITIAL_MIGRATION_RULES[0]] }) })),
      fallbackRecords: [],
    });
    expect(ok.status).toBe('ready');
    expect(ok.records).toHaveLength(1);
  });

  it('persists, recovers, redacts, and resets drafts safely', () => {
    const storage = createMemoryStorage();
    const saveRes = saveDraft(
      {
        ...createEmptyDraft(),
        fromState: 'Maharashtra',
        toState: 'Karnataka',
        citizenNotes: 'OTP is 123456 — do not keep',
        checkedEvidenceIds: ['ev-written-list'],
      },
      storage,
      fixedNow
    );
    expect(saveRes.saved).toBe(true);
    expect(saveRes.draft.citizenNotes).not.toContain('123456');

    const loaded = loadDraft(storage);
    expect(loaded.recovered).toBe(true);
    expect(loaded.draft.fromState).toBe('Maharashtra');

    storage.setItem(DRAFT_STORAGE_KEY, '{not-valid-json');
    const corrupt = loadDraft(storage);
    expect(corrupt.recovered).toBe(false);
    expect(corrupt.warning).toBeTruthy();

    clearDraft(storage);
    expect(loadDraft(storage).recovered).toBe(false);
  });

  it('keeps official references separate from user-entered notes in printable summaries', () => {
    const draft = {
      ...createEmptyDraft(),
      fromState: 'Maharashtra',
      toState: 'Tamil Nadu',
      checkedEvidenceIds: ['ev-written-list'],
      citizenNotes: 'Ask registrar office',
      evidenceChronology: [{ id: '1', date: '2026-12-20', summary: 'Submitted email enquiry' }],
    };
    const checklist = buildTransitionChecklist({
      evaluatedRecords: evaluated,
      transitionType: 'inter_state_university',
      checkedIds: draft.checkedEvidenceIds,
      fromState: draft.fromState,
      toState: draft.toState,
    });
    const summary = buildPrintableSummary({ draft, checklist, evaluatedRecords: evaluated.slice(0, 2) });
    expect(summary).toContain('NOT an official application');
    expect(summary).toContain('SECTION C: PUBLISHED OFFICIAL & GUIDANCE REFERENCES');
    expect(summary).toContain('SECTION D: CITIZEN-ENTERED NOTES & CHRONOLOGY');
    expect(summary).toContain('NOT official status');
  });

  it('provides multilingual-ready copy with safe English fallback', () => {
    expect(getChecklistCopy('hi').sectionTitle).toContain('अंतर-राज्यीय');
    expect(getChecklistCopy('bn').languageCode).toBe('bn');
    expect(getChecklistCopy('ta').languageCode).toBe('ta');
    expect(getChecklistCopy('unknown').sectionTitle).toBe(getChecklistCopy('en').sectionTitle);
  });
});
