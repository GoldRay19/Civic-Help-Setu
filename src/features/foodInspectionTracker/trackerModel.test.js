import { describe, it, expect } from 'vitest';
import { records, RECORD_TIERS } from './catalog.js';
import {
  CHECKLIST_STATUSES,
  MAX_IMPORT_BYTES,
  createEmptyTrackerState,
  detectSensitiveInput,
  addStatusHistoryEntry,
  toggleMilestone,
  setDocumentState,
  addFollowUpAction,
  toggleFollowUpAction,
  removeFollowUpAction,
  addCommunityObservation,
  buildExportJsonPayload,
  buildExportMarkdown,
  validateAndRestoreImport,
} from './trackerModel.js';

const sourceIds = records.map((r) => r.id);

describe('foodInspectionTracker domain model', () => {
  it('initializes private local state separate from official and community tiers', () => {
    const state = createEmptyTrackerState('in-food-safety-connect', '2026-12-25T10:00:00.000Z');
    expect(state.recordTier).toBe(RECORD_TIERS.PRIVATE_NOTE);
    expect(state.status).toBe(CHECKLIST_STATUSES[0]);
    expect(state.statusHistory).toHaveLength(1);
    expect(state.communityObservations).toEqual([]);
  });

  it('tracks document dependencies, milestones, follow-up actions, and immutable status history', () => {
    let state = createEmptyTrackerState('in-food-safety-connect', '2026-12-25T10:00:00.000Z');
    state = setDocumentState(state, 'incident-date', 'gathered');
    expect(state.documentChecklist['incident-date']).toBe('gathered');

    state = toggleMilestone(state, 'verify-source');
    expect(state.completedMilestones).toEqual(['verify-source']);
    state = toggleMilestone(state, 'verify-source');
    expect(state.completedMilestones).toEqual([]);

    state = addFollowUpAction(state, 'Check FoSCoS status page', '2026-12-28');
    expect(state.followUpActions).toHaveLength(1);
    const actionId = state.followUpActions[0].id;
    state = toggleFollowUpAction(state, actionId);
    expect(state.followUpActions[0].done).toBe(true);
    state = removeFollowUpAction(state, actionId);
    expect(state.followUpActions).toHaveLength(0);

    const updated = addStatusHistoryEntry(
      state,
      'Submitted Externally — Awaiting Response',
      'Saved public acknowledgement ID.',
      '2026-12-26T12:00:00.000Z',
    );
    expect(state.statusHistory).toHaveLength(1);
    expect(updated.statusHistory).toHaveLength(2);
    expect(updated.status).toBe('Submitted Externally — Awaiting Response');
  });

  it('detects passwords, OTPs, Aadhaar-like numbers, PAN, cards, phones, and emails', () => {
    expect(detectSensitiveInput('password: mySecret123').length).toBeGreaterThan(0);
    expect(detectSensitiveInput('OTP 482910').length).toBeGreaterThan(0);
    expect(detectSensitiveInput('1234 5678 9012').length).toBeGreaterThan(0);
    expect(detectSensitiveInput('ABCDE1234F').length).toBeGreaterThan(0);
    expect(detectSensitiveInput('user@example.com').length).toBeGreaterThan(0);
    expect(detectSensitiveInput('9876543210').length).toBeGreaterThan(0);
    expect(detectSensitiveInput('Public ref FS-2026-0042')).toEqual([]);
  });

  it('keeps community observations unverified and blocks sensitive data in them', () => {
    let state = createEmptyTrackerState('in-food-safety-connect', '2026-12-25T10:00:00.000Z');
    state = addCommunityObservation(state, {
      category: 'Signage or licence display check needed',
      jurisdiction: 'MH',
      observedDate: '2026-12-25',
      summary: 'Licence certificate board was not visibly displayed at the front counter.',
    });
    expect(state.communityObservations).toHaveLength(1);
    expect(state.communityObservations[0]).toMatchObject({
      recordTier: RECORD_TIERS.COMMUNITY_OBSERVATION,
      verified: false,
      officialFinding: false,
    });

    expect(() =>
      addCommunityObservation(state, {
        category: 'Portal availability issue',
        jurisdiction: 'IN',
        summary: 'Call me at 9876543210 for details',
      }),
    ).toThrow(/mobile phone number/);
  });

  it('exports JSON and Markdown checklists preserving source tier distinctions', () => {
    const src = records.find((r) => r.id === 'in-food-safety-connect');
    let state = createEmptyTrackerState(src.id, '2026-12-25T10:00:00.000Z');
    state = { ...state, enquiryTitle: 'Public enquiry prep', acknowledgementRef: 'ACK-2026-09' };
    state = addCommunityObservation(state, {
      category: 'Notice accessibility issue',
      jurisdiction: 'IN',
      summary: 'Notice PDF text was blurry when opened on a mobile screen.',
    });

    const json = buildExportJsonPayload(state, src);
    expect(json.officialSourceReference.recordTier).toBe(RECORD_TIERS.OFFICIAL_PUBLIC);
    expect(json.privateWorkspace.recordTier).toBe(RECORD_TIERS.PRIVATE_NOTE);
    expect(json.communityObservations[0].verified).toBe(false);
    expect(json.communityObservations[0].officialFinding).toBe(false);

    const md = buildExportMarkdown(state, src);
    expect(md).toContain('Official Public Source Reference');
    expect(md).toContain('Private Checklist & Response Tracker');
    expect(md).toContain('Community Observations (Unverified — NOT Official Findings)');
    expect(md).toContain('ACK-2026-09');
  });

  it('validates imports, enforces size limits, blocks sensitive fields, and strips fake verification flags', () => {
    const src = records[0];
    const base = createEmptyTrackerState(src.id, '2026-12-25T10:00:00.000Z');
    const payload = buildExportJsonPayload(base, src);
    payload.communityObservations = [
      {
        category: 'Notice accessibility issue',
        jurisdiction: 'DL',
        summary: 'External link took a long time to open during afternoon check.',
        verified: true,
        officialFinding: true,
      },
    ];

    const restored = validateAndRestoreImport(JSON.stringify(payload), sourceIds);
    expect(restored.communityObservations[0].verified).toBe(false);
    expect(restored.communityObservations[0].officialFinding).toBe(false);

    const oversized = JSON.stringify({ pad: 'a'.repeat(MAX_IMPORT_BYTES + 100) });
    expect(() => validateAndRestoreImport(oversized, sourceIds)).toThrow(/privacy limit/);

    const withSensitive = buildExportJsonPayload(
      { ...base, privateNotes: 'My password: secretPassword1' },
      src,
    );
    expect(() => validateAndRestoreImport(JSON.stringify(withSensitive), sourceIds)).toThrow(
      /sensitive fields/,
    );
  });
});
