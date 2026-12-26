import { describe, it, expect } from 'vitest';
import {
  DOCUMENT_DEPENDENCIES,
  buildJsonExport,
  buildStatusHistory,
  buildTextSummary,
  checkSensitiveText,
  computeFollowUp,
  createEmptyDraft,
  recoverDraft,
  validateAckRef,
  validateDraft,
} from './workflow.js';

describe('roadSafetyAudit workflow & privacy guardrails', () => {
  it('blocks passwords, OTPs, emails, Aadhaar/phone runs, vehicle plates, and victim terms', () => {
    expect(checkSensitiveText('Raised crossing signage missing near junction').clean).toBe(true);
    expect(checkSensitiveText('Do not share OTP 123456').clean).toBe(false);
    expect(checkSensitiveText('My password is secret').clean).toBe(false);
    expect(checkSensitiveText('Contact me at citizen@example.com').clean).toBe(false);
    expect(checkSensitiveText('Phone 9876543210').clean).toBe(false);
    expect(checkSensitiveText('Aadhaar 2345 6789 0123').clean).toBe(false);
    expect(checkSensitiveText('Vehicle DL01AB1234 involved').clean).toBe(false);
    expect(checkSensitiveText('FIR No 412/2025 filed').clean).toBe(false);
  });

  it('validates acknowledgement reference labels strictly', () => {
    expect(validateAckRef('').valid).toBe(true);
    expect(validateAckRef('ACK-2026/01_A').valid).toBe(true);
    expect(validateAckRef('9876543210').valid).toBe(false);
    expect(validateAckRef('otp-123').valid).toBe(false);
    expect(validateAckRef('user@example.com').valid).toBe(false);
    expect(validateAckRef('A'.repeat(41)).valid).toBe(false);
  });

  it('orders milestones chronologically and rejects future or duplicate entries', () => {
    const draft = createEmptyDraft('MH', '2026-12-25');
    draft.milestones = [
      { id: 'ms-2', date: '2026-12-20', kindId: 'community_obs', note: 'Lighting still dim' },
      { id: 'ms-1', date: '2026-12-10', kindId: 'audit_noted', note: 'Audit list reviewed' },
    ];
    expect(validateDraft(draft, '2026-12-25')).toBeNull();
    const history = buildStatusHistory(draft.milestones);
    expect(history[0].date).toBe('2026-12-10');
    expect(history[0].channel).toBe('official_public');
    expect(history[1].date).toBe('2026-12-20');
    expect(history[1].channel).toBe('community_observation');

    const futureDraft = {
      ...draft,
      milestones: [{ id: 'ms-3', date: '2026-12-26', kindId: 'audit_noted', note: '' }],
    };
    expect(validateDraft(futureDraft, '2026-12-25')).toMatch(/future/i);

    const dupDraft = {
      ...draft,
      milestones: [
        { id: 'ms-1', date: '2026-12-10', kindId: 'audit_noted', note: 'Same note' },
        { id: 'ms-2', date: '2026-12-10', kindId: 'audit_noted', note: 'same note' },
      ],
    };
    expect(validateDraft(dupDraft, '2026-12-25')).toMatch(/duplicate/i);
  });

  it('separates official updates, community observations, and private notes in follow-up logic', () => {
    const draft = createEmptyDraft('IN-NAT', '2026-12-25');
    draft.checkedDependencies = [...DOCUMENT_DEPENDENCIES];
    draft.ackRef = 'ACK-2026-07';
    draft.privateNote = 'Remember to check next month';
    draft.milestones = [
      { id: 'ms-1', date: '2026-12-01', kindId: 'work_update_published', note: 'Tender posted' },
      { id: 'ms-2', date: '2026-12-10', kindId: 'community_obs', note: 'Barrier still damaged' },
      { id: 'ms-3', date: '2026-12-11', kindId: 'enquiry_prepared', note: 'Local reminder' },
    ];

    const plan = computeFollowUp(draft, '2026-12-25');
    expect(plan.readiness).toBe('ready_to_review');
    expect(plan.hasAck).toBe(true);
    expect(plan.counts).toEqual({
      official: 1,
      community: 1,
      privateEntries: 1,
      hasPrivateNote: true,
    });
    expect(plan.actions.some((a) => a.includes('without a published post-work review'))).toBe(true);
    expect(plan.actions.some((a) => a.includes('unverified community observation'))).toBe(true);
  });

  it('excludes private notes by default in text and JSON exports, and supports opt-in', () => {
    const draft = createEmptyDraft('TN', '2026-12-25');
    draft.privateNote = 'STRICTLY PRIVATE MEMO';
    draft.milestones = [
      { id: 'ms-1', date: '2026-12-10', kindId: 'audit_noted', note: 'Official notice checked' },
      { id: 'ms-2', date: '2026-12-12', kindId: 'community_obs', note: 'Sign obscured by branch' },
      { id: 'ms-3', date: '2026-12-13', kindId: 'enquiry_prepared', note: 'Private prep item' },
    ];

    const defaultTxt = buildTextSummary(draft, ['ref-1'], { referenceDate: '2026-12-25' });
    expect(defaultTxt).toContain('SECTION 1 — OFFICIAL PUBLIC RECORDS & MILESTONES');
    expect(defaultTxt).toContain('SECTION 2 — COMMUNITY OBSERVATIONS (UNVERIFIED');
    expect(defaultTxt).not.toContain('STRICTLY PRIVATE MEMO');
    expect(defaultTxt).not.toContain('SECTION 3 — PRIVATE USER NOTE');

    const optInTxt = buildTextSummary(draft, ['ref-1'], {
      includePrivateNotes: true,
      referenceDate: '2026-12-25',
    });
    expect(optInTxt).toContain('STRICTLY PRIVATE MEMO');

    const defaultJson = JSON.parse(
      buildJsonExport(draft, ['ref-1'], { referenceDate: '2026-12-25' }),
    );
    expect(defaultJson.privateNote).toBeUndefined();
    expect(defaultJson.milestones.some((m) => m.kindId === 'enquiry_prepared')).toBe(false);

    const optInJson = JSON.parse(
      buildJsonExport(draft, ['ref-1'], {
        includePrivateNotes: true,
        referenceDate: '2026-12-25',
      }),
    );
    expect(optInJson.privateNote).toBe('STRICTLY PRIVATE MEMO');
    expect(optInJson.milestones.some((m) => m.kindId === 'enquiry_prepared')).toBe(true);
  });

  it('recovers valid drafts and rejects cross-jurisdiction imports', () => {
    const draft = createEmptyDraft('MH', '2026-12-25');
    draft.corridorLabel = 'State Highway 48 Junction';
    const restored = recoverDraft(draft, 'MH', '2026-12-25');
    expect(restored.corridorLabel).toBe('State Highway 48 Junction');
    expect(() => recoverDraft(draft, 'TN', '2026-12-25')).toThrow(/different jurisdiction/i);
  });
});
