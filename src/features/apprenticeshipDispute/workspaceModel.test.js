import { describe, expect, it } from 'vitest';
import {
  appendStatusEvent,
  blankDraft,
  buildGuidanceChecks,
  buildPrintableSummary,
  documentCategories,
  milestoneStatuses,
  processStages,
  validateImportedDraft,
  validatePrivateText,
  validateWorkspaceDraft,
} from './workspaceModel';

describe('apprenticeship dispute workspace model', () => {
  it('blocks sensitive inputs without echoing offending values', () => {
    const sensitiveSamples = [
      'My OTP is 492817',
      'portal password secret',
      'Aadhaar 2345 6789 0123',
      'PAN ABCDE1234F attached',
      'IFSC SBIN0001234 for transfer',
      'email me at student@gmail.com',
      'upi handle test@okaxis',
      'bank account 12345678901',
    ];

    for (const sample of sensitiveSamples) {
      const check = validatePrivateText(sample);
      expect(check.clean).toBe(false);
      expect(check.reasons.length).toBeGreaterThan(0);
      expect(check.reasons.join(' ')).not.toContain('492817');
      expect(check.reasons.join(' ')).not.toContain('ABCDE1234F');
      expect(check.reasons.join(' ')).not.toContain('SBIN0001234');
      expect(check.reasons.join(' ')).not.toContain('student@gmail.com');
    }

    expect(
      validatePrivateText(
        'Requested written clarification on March stipend calculation and attendance approval.',
      ).clean,
    ).toBe(true);
  });

  it('validates status history transitions, deduplicates events, and orders chronologically', () => {
    const first = appendStatusEvent(
      [],
      {
        date: '2026-12-20',
        stage: processStages[3],
        status: milestoneStatuses[2],
        summary: 'Sent written reconciliation request.',
      },
      '2026-12-25',
    );
    const second = appendStatusEvent(
      first,
      {
        date: '2026-12-10',
        stage: processStages[0],
        status: milestoneStatuses[1],
        summary: 'Checked registered contract status.',
      },
      '2026-12-25',
    );

    expect(second.map((item) => item.date)).toEqual(['2026-12-10', '2026-12-20']);

    // Duplicate rejected
    expect(() =>
      appendStatusEvent(second, second[0], '2026-12-25'),
    ).toThrow(/already recorded/);

    // Future date rejected
    expect(() =>
      appendStatusEvent(
        second,
        {
          date: '2026-12-30',
          stage: processStages[1],
          status: milestoneStatuses[0],
          summary: 'Future event.',
        },
        '2026-12-25',
      ),
    ).toThrow(/non-future/);

    // Sensitive content in status event rejected
    expect(() =>
      appendStatusEvent(
        second,
        {
          date: '2026-12-21',
          stage: processStages[1],
          status: milestoneStatuses[1],
          summary: 'Shared OTP 123456 with clerk',
        },
        '2026-12-25',
      ),
    ).toThrow(/Remove/);
  });

  it('validates drafts, detects conflicts, and separates official/observation/private sections', () => {
    const draft = {
      ...blankDraft,
      jurisdiction: 'MH',
      disputeStartDate: '2026-11-15',
      noticeDate: '2026-12-10',
      lastFollowUpDate: '2026-11-01',
      attendanceStatus: 'Pending approval',
      stipendStatus: 'Marked paid — not received',
      schemeTrack: 'NATS / Graduate & Diploma',
      documents: [documentCategories[1]],
      statusHistory: [
        {
          date: '2026-11-20',
          stage: processStages[0],
          status: milestoneStatuses[1],
          summary: 'Reviewed stipend clause locally.',
        },
      ],
    };

    expect(validateWorkspaceDraft(draft, '2026-12-25')).toBe('');

    const hints = buildGuidanceChecks(draft).join(' ');
    expect(hints).toMatch(/Dates conflict/);
    expect(hints).toMatch(/notice date/);
    expect(hints).toMatch(/attendance/i);
    expect(hints).toMatch(/DBT share/i);
    expect(hints).toMatch(/regional Board/i);
    expect(hints).toMatch(/Document gap/);

    const printed = buildPrintableSummary(draft, ['mh-rdsde-authority · https://rdsdemaharashtra.dgt.gov.in/'], '2026-12-25');
    expect(printed).toContain('OFFICIAL DISCLOSURES (read-only provenance)');
    expect(printed).toContain('RESIDENT OBSERVATIONS (unverified user-entered facts)');
    expect(printed).toContain('PRIVATE NOTES (local only — keep confidential)');
    expect(printed).toContain('STATUS HISTORY & FOLLOW-UP MILESTONES');
    expect(printed).toContain('COMPETENT AUTHORITY NOTICE');
    expect(printed).toContain('[x] Stipend clause & training period excerpt');
  });

  it('sanitizes imported JSON checklists and rejects untrusted or mismatched payloads', () => {
    const payload = JSON.stringify({
      ...blankDraft,
      jurisdiction: 'KA',
      documents: [documentCategories[0]],
      officialReferences: ['https://phishing.example.com'],
      approved: true,
    });

    const okResult = validateImportedDraft(payload, 'KA', '2026-12-25');
    expect(okResult.ok).toBe(true);
    expect(okResult.draft.officialReferences).toBeUndefined();
    expect(okResult.draft.approved).toBeUndefined();

    expect(validateImportedDraft(payload, 'MH', '2026-12-25').ok).toBe(false);
    expect(validateImportedDraft('not json', 'KA', '2026-12-25').ok).toBe(false);
    expect(validateImportedDraft('a'.repeat(20000), 'KA', '2026-12-25').ok).toBe(false);
  });
});
