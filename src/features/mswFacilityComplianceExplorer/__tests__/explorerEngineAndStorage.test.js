import { describe, expect, it } from 'vitest';
import {
  createUserReminder,
  escapeCsvCell,
  exportComplianceBundleJson,
  exportComplianceRecordsCsv,
  filterAndExplainRecords,
  summarizeComplianceCounts,
  transitionModerationCase,
} from '../explorerEngine.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from '../storage.js';
import { DISCLOSURE_RECORDS, FACILITIES } from '../catalog.js';
import { KNOWLEDGE_LAYERS, MODERATION_STATES, RECORD_STATUSES, STORAGE_KEY } from '../constants.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../../../services/sensitiveStorageGuardService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('MSW facility search engine, moderation transitions, reminders & storage (#5234)', () => {
  it('supports plain-language and official-term search with transparent match explanations', () => {
    const plainSmell = filterAndExplainRecords(
      DISCLOSURE_RECORDS,
      { search: 'bad smell' },
      { facilities: FACILITIES },
    );
    expect(plainSmell.length).toBeGreaterThan(0);
    expect(plainSmell.some((r) => r.matchReasons.some((m) => m.includes('Plain-language match')))).toBe(true);

    const officialCto = filterAndExplainRecords(
      DISCLOSURE_RECORDS,
      { search: 'Form II', jurisdiction: 'Karnataka' },
      { facilities: FACILITIES },
    );
    expect(officialCto.length).toBeGreaterThan(0);
    expect(officialCto.every((r) => r.jurisdiction.state === 'Karnataka')).toBe(true);
    expect(officialCto[0].matchReasons).toContain('Jurisdiction: Karnataka');
  });

  it('keeps missing disclosures out of violation totals and separates knowledge layers', () => {
    const all = filterAndExplainRecords(DISCLOSURE_RECORDS, {}, { facilities: FACILITIES });
    const summary = summarizeComplianceCounts(all);
    expect(summary.missingDisclosureCount).toBeGreaterThanOrEqual(2);
    expect(summary.missingTreatedAsViolations).toBe(0);
    expect(summary.officialCount).toBeGreaterThan(0);
    expect(summary.guidanceCount).toBe(1);
    expect(summary.communityCount).toBe(1);

    const onlyOfficial = filterAndExplainRecords(
      DISCLOSURE_RECORDS,
      { knowledgeLayer: KNOWLEDGE_LAYERS.OFFICIAL },
      { facilities: FACILITIES },
    );
    expect(onlyOfficial.every((r) => r.knowledgeLayer === KNOWLEDGE_LAYERS.OFFICIAL)).toBe(true);
  });

  it('enforces moderation state transitions and append-only audit history', () => {
    const base = {
      id: 'MSW-COR-1',
      moderationState: MODERATION_STATES.PENDING_REVIEW,
      revision: 1,
      auditHistory: [],
    };
    const next = transitionModerationCase(base, {
      nextStatus: MODERATION_STATES.CORRECTION_ACCEPTED,
      actorId: 'usr_admin',
      actorRole: 'admin',
      note: 'Verified against MPCB PDF',
      decidedAt: '2026-12-28',
    });
    expect(next.moderationState).toBe(MODERATION_STATES.CORRECTION_ACCEPTED);
    expect(next.revision).toBe(2);
    expect(next.auditHistory).toHaveLength(1);

    expect(() =>
      transitionModerationCase(next, { nextStatus: MODERATION_STATES.PENDING_REVIEW }),
    ).toThrow(/not permitted/);
  });

  it('distinguishes user-entered reminders from official deadlines and enforces consent-gated storage', () => {
    expect(STORAGE_INVENTORY_ALLOWLIST[STORAGE_KEY]).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST[STORAGE_KEY].consentRequired).toBe(true);

    const rem = createUserReminder({
      facilityId: 'fac-mh-pmc-hadapsar',
      facilityName: 'Hadapsar Plant',
      reminderDate: '2027-01-20',
      note: 'Check updated quarterly report',
    });
    expect(rem.isOfficialDeadline).toBe(false);
    expect(rem.dateSource).toBe('user_entered_reminder_date');

    const storage = createMemoryStorage();
    // Without consent: nothing persisted to localStorage
    saveWorkspaceState({ consentGranted: false, reminders: [rem] }, storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    // With consent: safely persisted
    saveWorkspaceState({ consentGranted: true, reminders: [rem] }, storage);
    const loaded = loadWorkspaceState(storage);
    expect(loaded.reminders).toHaveLength(1);

    // Rejects PII
    expect(() =>
      saveWorkspaceState(
        { consentGranted: true, reminders: [{ ...rem, note: 'My Aadhaar 5544 3322 1100' }] },
        storage,
      ),
    ).toThrow();

    clearWorkspaceState(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('neutralizes CSV formula injection and separates community data in JSON exports', () => {
    expect(escapeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(escapeCsvCell('+SUM(A1)')).toBe("'+SUM(A1)");
    const csv = exportComplianceRecordsCsv(DISCLOSURE_RECORDS.slice(0, 2));
    expect(csv).toContain('Record ID,Version');

    const bundle = JSON.parse(
      exportComplianceBundleJson({
        records: DISCLOSURE_RECORDS,
        reminders: [],
        filters: {},
      }),
    );
    expect(bundle.officialRecords.length).toBeGreaterThan(0);
    expect(bundle.unverifiedCommunityObservations.length).toBe(1);
    expect(bundle.officialRecords.some((r) => r.status === RECORD_STATUSES.UNVERIFIED)).toBe(false);
  });
});
