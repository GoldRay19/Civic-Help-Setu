import { describe, expect, it } from 'vitest';
import { EMERGENCY_HELPLINES } from '../../data/emergencyHelplines.js';
import { BASELINE_HELPLINES, PROVENANCE_OVERLAY, URGENT_FALLBACK_GUIDANCE } from './catalog.js';
import { escapeCsvCell, validateEvidenceUrl } from './privacy.js';
import {
  buildPublicDirectoryView,
  buildPublicQueueSummary,
  createInitialWorkflowState,
  evaluateSourceFreshness,
  exportAuditLogCsv,
  submitHelplineReport,
  transitionReportStatus,
} from './reportEngine.js';
import { REPORT_STATUSES, ROLES, SOURCE_STATUSES, STORAGE_KEY } from './schema.js';
import { clearPersistedState, loadPersistedState, savePersistedState } from './storage.js';

const REF_DATE = '2026-12-30';
const NOW = new Date('2026-12-30T10:00:00.000Z');

function makeValidReport(overrides = {}) {
  return {
    listingId: 'disaster-management-1070',
    issueType: 'wrong_jurisdiction',
    jurisdiction: 'Maharashtra',
    attemptedDate: '2026-12-29',
    attemptedTimeWindow: 'Morning 10 AM',
    description: 'Calling 1070 reached the state control room rather than a national NDMA desk.',
    suggestedNumber: '1078',
    evidenceUrl: 'https://sachet.ndma.gov.in/alerts?token=abc123',
    evidenceNote: 'Listed on official NDMA alert page.',
    ...overrides,
  };
}

describe('catalog & baseline invariants', () => {
  it('keeps src/data/emergencyHelplines.js untouched as needs-review', () => {
    expect(EMERGENCY_HELPLINES.length).toBeGreaterThan(0);
    expect(
      EMERGENCY_HELPLINES.every(
        (h) =>
          h.verificationStatus === 'needs-review' &&
          h.sourceUrl === null &&
          h.lastVerifiedAt === null
      )
    ).toBe(true);
  });

  it('uses only valid HTTPS .gov.in/.nic.in URLs or null in provenance overlay and fallback guidance', () => {
    for (const baseline of BASELINE_HELPLINES) {
      const overlay = PROVENANCE_OVERLAY[baseline.id];
      expect(overlay).toBeTruthy();
      if (overlay.sourceUrl !== null) {
        const check = validateEvidenceUrl(overlay.sourceUrl, {
          requireHttps: true,
          requireOfficial: true,
        });
        expect(check.ok).toBe(true);
        expect(check.isOfficial).toBe(true);
      } else {
        expect(overlay.sourceStatus).toBe(SOURCE_STATUSES.UNAVAILABLE);
        expect(overlay.lastVerifiedDate).toBeNull();
      }
    }
    for (const fb of URGENT_FALLBACK_GUIDANCE) {
      if (fb.sourceUrl) {
        expect(
          validateEvidenceUrl(fb.sourceUrl, { requireHttps: true, requireOfficial: true }).ok
        ).toBe(true);
      }
    }
  });

  it('evaluates fresh, aging, stale, and unavailable source states accurately', () => {
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://112.gov.in/', sourceStatus: 'verified', lastVerifiedDate: '2026-12-20' },
        REF_DATE
      )
    ).toBe('fresh');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://112.gov.in/', sourceStatus: 'verified', lastVerifiedDate: '2026-11-01' },
        REF_DATE
      )
    ).toBe('aging');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://112.gov.in/', sourceStatus: 'verified', lastVerifiedDate: '2026-09-01' },
        REF_DATE
      )
    ).toBe('stale');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://pib.gov.in/', sourceStatus: 'stale', lastVerifiedDate: null },
        REF_DATE
      )
    ).toBe('stale');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: null, sourceStatus: 'unavailable', lastVerifiedDate: null },
        REF_DATE
      )
    ).toBe('unavailable');
  });
});

describe('submission validation & public listing isolation', () => {
  it('accepts a valid report, strips query strings, and leaves public listing unchanged', () => {
    const initial = createInitialWorkflowState();
    const beforeView = buildPublicDirectoryView(initial, { referenceDate: REF_DATE });
    const before1070 = beforeView.find((item) => item.id === 'disaster-management-1070');

    const res = submitHelplineReport(initial, makeValidReport(), {
      now: NOW,
      referenceDate: REF_DATE,
    });
    expect(res.ok).toBe(true);
    expect(res.report.status).toBe(REPORT_STATUSES.SUBMITTED);
    expect(res.report.evidenceUrl).toBe('https://sachet.ndma.gov.in/alerts');
    expect(res.report.evidenceUrlIsOfficial).toBe(true);

    const afterView = buildPublicDirectoryView(res.state, { referenceDate: REF_DATE });
    const after1070 = afterView.find((item) => item.id === 'disaster-management-1070');
    expect(after1070.number).toBe(before1070.number);
    expect(after1070.jurisdictionScope).toBe(before1070.jurisdictionScope);
    expect(after1070.openReportCount).toBe(1);
    expect(after1070.hasPendingReview).toBe(true);
    // Unverified suggested number and notes must never leak into public projection
    expect(JSON.stringify(after1070)).not.toContain('state control room rather than');
    expect(after1070.suggestedNumber).toBeUndefined();
  });

  it('validates description length, future dates, phone format, and duplicate-listing selection', () => {
    const initial = createInitialWorkflowState();
    expect(
      submitHelplineReport(initial, makeValidReport({ description: 'Too short' }), {
        now: NOW,
        referenceDate: REF_DATE,
      }).ok
    ).toBe(false);

    expect(
      submitHelplineReport(initial, makeValidReport({ attemptedDate: '2027-01-05' }), {
        now: NOW,
        referenceDate: REF_DATE,
      }).errorCode
    ).toBe('validation_failed');

    expect(
      submitHelplineReport(initial, makeValidReport({ suggestedNumber: 'abc-invalid' }), {
        now: NOW,
        referenceDate: REF_DATE,
      }).errorCode
    ).toBe('validation_failed');

    expect(
      submitHelplineReport(
        initial,
        makeValidReport({
          listingId: 'women-helpline-181',
          issueType: 'duplicated',
          duplicateListingId: 'women-helpline-181',
        }),
        { now: NOW, referenceDate: REF_DATE }
      ).errorCode
    ).toBe('validation_failed');

    const dupListingOk = submitHelplineReport(
      initial,
      makeValidReport({
        listingId: 'women-helpline-181',
        issueType: 'duplicated',
        duplicateListingId: 'women-distress-1091',
        suggestedNumber: '',
      }),
      { now: NOW, referenceDate: REF_DATE }
    );
    expect(dupListingOk.ok).toBe(true);
  });
});

describe('duplicate report detection & linking', () => {
  it('blocks silent exact duplicates and supports explicit corroborating duplicate linking', () => {
    const initial = createInitialWorkflowState();
    const first = submitHelplineReport(initial, makeValidReport(), {
      now: NOW,
      referenceDate: REF_DATE,
    });
    expect(first.ok).toBe(true);

    const second = submitHelplineReport(
      first.state,
      makeValidReport({
        jurisdiction: '  maharashtra ',
        suggestedNumber: '1078',
      }),
      { now: NOW, referenceDate: REF_DATE }
    );
    expect(second.ok).toBe(false);
    expect(second.errorCode).toBe('duplicate_detected');
    expect(second.duplicateOfId).toBe(first.report.id);

    const linked = submitHelplineReport(first.state, makeValidReport(), {
      now: NOW,
      referenceDate: REF_DATE,
      allowLinkAsDuplicate: true,
    });
    expect(linked.ok).toBe(true);
    expect(linked.linkedAsDuplicate).toBe(true);
    expect(linked.report.status).toBe(REPORT_STATUSES.DUPLICATE_OF);
    expect(linked.report.duplicateOfReportId).toBe(first.report.id);

    const summary = buildPublicQueueSummary(linked.state);
    expect(summary.openTotal).toBe(1);
    expect(summary.byStatus[REPORT_STATUSES.DUPLICATE_OF]).toBe(1);
  });

  it('prevents reviewers from linking a report to itself or creating duplicate cycles', () => {
    const r1 = submitHelplineReport(createInitialWorkflowState(), makeValidReport(), {
      now: NOW,
      referenceDate: REF_DATE,
    });
    const r2 = submitHelplineReport(
      r1.state,
      makeValidReport({ jurisdiction: 'Gujarat', suggestedNumber: '' }),
      { now: NOW, referenceDate: REF_DATE }
    );

    const selfLink = transitionReportStatus(
      r2.state,
      {
        reportId: r1.report.id,
        toStatus: REPORT_STATUSES.DUPLICATE_OF,
        duplicateOfReportId: r1.report.id,
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(selfLink.ok).toBe(false);
    expect(selfLink.errorCode).toBe('invalid_duplicate_target');

    const link1to2 = transitionReportStatus(
      r2.state,
      {
        reportId: r1.report.id,
        toStatus: REPORT_STATUSES.DUPLICATE_OF,
        duplicateOfReportId: r2.report.id,
        reviewerNote: 'Same underlying helpline discrepancy reported earlier.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(link1to2.ok).toBe(true);

    const cycle = transitionReportStatus(
      link1to2.state,
      {
        reportId: r2.report.id,
        toStatus: REPORT_STATUSES.DUPLICATE_OF,
        duplicateOfReportId: r1.report.id,
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(cycle.ok).toBe(false);
    expect(cycle.errorCode).toBe('invalid_duplicate_target');
  });
});

describe('malicious submissions, personal data & CSV safety', () => {
  it.each([
    '<script>alert(1)</script> number failed',
    '<img src=x onerror=alert(1)> disconnected',
    '<svg onload=alert(1)> test issue',
    'javascript:alert(1) click here to fix',
    'hidden bidi override \u202e text here',
    'null byte \u0000 inside description',
  ])('blocks malicious description payload: %s', (payload) => {
    const res = submitHelplineReport(
      createInitialWorkflowState(),
      makeValidReport({ description: payload }),
      { now: NOW, referenceDate: REF_DATE }
    );
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('malicious_input_blocked');
    expect(res.state.reports).toHaveLength(0);
    expect(res.state.auditLog[0].action).toBe('submission_blocked');
    expect(res.state.auditLog[0].reason).not.toContain(payload);
  });

  it('rejects unsafe URL schemes, credentials, and lookalike .gov.in hosts', () => {
    expect(validateEvidenceUrl('javascript:alert(1)').ok).toBe(false);
    expect(validateEvidenceUrl('vbscript:msgbox(1)').ok).toBe(false);
    expect(validateEvidenceUrl('data:text/html,<script>').ok).toBe(false);
    expect(validateEvidenceUrl('file:///etc/passwd').ok).toBe(false);
    expect(validateEvidenceUrl('https://user:pass@112.gov.in/').ok).toBe(false);

    const lookalike = validateEvidenceUrl('https://112.gov.in.evil.example/', {
      requireHttps: true,
      requireOfficial: true,
    });
    expect(lookalike.ok).toBe(false);

    const nonOfficial = validateEvidenceUrl('https://not-gov.in/', {
      requireHttps: true,
      requireOfficial: true,
    });
    expect(nonOfficial.ok).toBe(false);

    const rawIp = validateEvidenceUrl('https://127.0.0.1/help', {
      requireHttps: true,
      requireOfficial: true,
    });
    expect(rawIp.ok).toBe(false);

    const httpOnly = validateEvidenceUrl('http://112.gov.in/', {
      requireHttps: true,
      requireOfficial: true,
    });
    expect(httpOnly.ok).toBe(false);
  });

  it('blocks prototype-pollution and mass-assignment keys', () => {
    const protoPayload = JSON.parse(
      '{"listingId":"national-emergency-112","issueType":"disconnected","jurisdiction":"Delhi","description":"Line did not connect twice today.","__proto__":{"polluted":true}}'
    );
    const protoRes = submitHelplineReport(createInitialWorkflowState(), protoPayload, {
      now: NOW,
      referenceDate: REF_DATE,
    });
    expect(protoRes.ok).toBe(false);
    expect(protoRes.errorCode).toBe('forbidden_fields');
    expect(({}).polluted).toBeUndefined();

    const massAssign = submitHelplineReport(
      createInitialWorkflowState(),
      makeValidReport({ role: 'reviewer', status: 'verified_correction_staged', approved: true }),
      { now: NOW, referenceDate: REF_DATE }
    );
    expect(massAssign.ok).toBe(false);
    expect(massAssign.errorCode).toBe('forbidden_fields');
  });

  it.each([
    'Contact me at citizen@example.com for details',
    'My personal number 9876543210 was not answered',
    'Aadhaar 2345 6789 0123 failed during call',
    'My PAN is ABCDE1234F please update',
    'Location was 28.6139, 77.2090 when I tried',
    'Officer: Rahul Sharma answered rudely',
    'Spoken to Mr. Rajesh Verma at the desk',
    'They asked for OTP 123456 on the call',
  ])('blocks personal or staff details: %s', (text) => {
    const res = submitHelplineReport(
      createInitialWorkflowState(),
      makeValidReport({ description: text }),
      { now: NOW, referenceDate: REF_DATE }
    );
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('sensitive_data_detected');
    expect(res.state.reports).toHaveLength(0);
  });

  it('rejects disallowed personal keys on submission payload', () => {
    const res = submitHelplineReport(
      createInitialWorkflowState(),
      makeValidReport({ staffName: 'Some Person' }),
      { now: NOW, referenceDate: REF_DATE }
    );
    expect(res.ok).toBe(false);
    expect(res.errorCode).toBe('personal_field_rejected');
  });

  it('neutralizes CSV formula injection (CWE-1236)', () => {
    expect(escapeCsvCell('=CMD|\' /C calc\'!A0')).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell('  +1+1')).toBe("'  +1+1");
    expect(escapeCsvCell('-2+3')).toBe("'-2+3");
    expect(escapeCsvCell('@SUM(1+1)')).toBe("'@SUM(1+1)");

    const csv = exportAuditLogCsv([
      {
        id: 'aud-1',
        timestamp: NOW.toISOString(),
        action: 'note',
        actorLabel: 'Reviewer (local workflow role)',
        reportId: 'EHR-1',
        listingId: 'national-emergency-112',
        fromStatus: 'submitted',
        toStatus: 'rejected',
        sourceUrl: '',
        reason: '=HYPERLINK("https://evil.example","click")',
      },
    ]);
    expect(csv).toContain("'=HYPERLINK(");
  });
});

describe('reviewer workflow, contact corrections & audit history', () => {
  it('enforces reviewer role and valid state-machine transitions', () => {
    const sub = submitHelplineReport(createInitialWorkflowState(), makeValidReport(), {
      now: NOW,
      referenceDate: REF_DATE,
    });

    const unauth = transitionReportStatus(
      sub.state,
      { reportId: sub.report.id, toStatus: REPORT_STATUSES.UNDER_REVIEW },
      { actorRole: ROLES.RESIDENT, now: NOW, referenceDate: REF_DATE }
    );
    expect(unauth.ok).toBe(false);
    expect(unauth.errorCode).toBe('unauthorized_role');

    const skipReview = transitionReportStatus(
      sub.state,
      {
        reportId: sub.report.id,
        toStatus: REPORT_STATUSES.VERIFIED_CORRECTION_STAGED,
        authoritativeSourceUrl: 'https://sachet.ndma.gov.in/',
        lastVerifiedDate: REF_DATE,
        reviewerNote: 'Attempting to skip under_review step.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(skipReview.ok).toBe(false);
    expect(skipReview.errorCode).toBe('invalid_transition');
  });

  it('requires official HTTPS URL, non-future fresh date, and note before staging a correction', () => {
    const sub = submitHelplineReport(createInitialWorkflowState(), makeValidReport(), {
      now: NOW,
      referenceDate: REF_DATE,
    });
    const inReview = transitionReportStatus(
      sub.state,
      {
        reportId: sub.report.id,
        toStatus: REPORT_STATUSES.UNDER_REVIEW,
        reviewerNote: 'Checking official NDMA portal.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(inReview.ok).toBe(true);

    const nonOfficial = transitionReportStatus(
      inReview.state,
      {
        reportId: sub.report.id,
        toStatus: REPORT_STATUSES.VERIFIED_CORRECTION_STAGED,
        authoritativeSourceUrl: 'https://random-blog.example/1078',
        lastVerifiedDate: REF_DATE,
        reviewerNote: 'Checked on unofficial site.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(nonOfficial.ok).toBe(false);
    expect(nonOfficial.errorCode).toBe('invalid_authoritative_source');

    const futureDate = transitionReportStatus(
      inReview.state,
      {
        reportId: sub.report.id,
        toStatus: REPORT_STATUSES.VERIFIED_CORRECTION_STAGED,
        authoritativeSourceUrl: 'https://ndma.gov.in/',
        lastVerifiedDate: '2027-01-10',
        reviewerNote: 'Verified against NDMA helpline notice.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(futureDate.ok).toBe(false);
    expect(futureDate.errorCode).toBe('future_verified_date');

    const staleDate = transitionReportStatus(
      inReview.state,
      {
        reportId: sub.report.id,
        toStatus: REPORT_STATUSES.VERIFIED_CORRECTION_STAGED,
        authoritativeSourceUrl: 'https://ndma.gov.in/',
        lastVerifiedDate: '2026-08-01',
        reviewerNote: 'Verified against older NDMA page.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(staleDate.ok).toBe(false);
    expect(staleDate.errorCode).toBe('stale_verified_date');

    const maliciousNote = transitionReportStatus(
      inReview.state,
      {
        reportId: sub.report.id,
        toStatus: REPORT_STATUSES.VERIFIED_CORRECTION_STAGED,
        authoritativeSourceUrl: 'https://ndma.gov.in/',
        lastVerifiedDate: REF_DATE,
        reviewerNote: '<script>alert(1)</script> verified on portal.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(maliciousNote.ok).toBe(false);
    expect(maliciousNote.errorCode).toBe('malicious_input_blocked');

    // Public listing remains unchanged after all rejected verification attempts
    const stillUnchanged = buildPublicDirectoryView(inReview.state, { referenceDate: REF_DATE }).find(
      (i) => i.id === 'disaster-management-1070'
    );
    expect(stillUnchanged.number).toBe('1070');

    const staged = transitionReportStatus(
      inReview.state,
      {
        reportId: sub.report.id,
        toStatus: REPORT_STATUSES.VERIFIED_CORRECTION_STAGED,
        authoritativeSourceUrl: 'https://ndma.gov.in/helplines',
        sourceLabel: 'NDMA Official Helpline Page',
        lastVerifiedDate: REF_DATE,
        correctedNumber: '1078',
        correctedJurisdiction: 'National — NDMA Control Room',
        correctedStatus: SOURCE_STATUSES.VERIFIED,
        reviewerNote: 'Confirmed 1078 is NDMA Control Room while 1070 routes to State EOCs.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(staged.ok).toBe(true);

    const updatedView = buildPublicDirectoryView(staged.state, { referenceDate: REF_DATE }).find(
      (i) => i.id === 'disaster-management-1070'
    );
    expect(updatedView.number).toBe('1078');
    expect(updatedView.hasVerifiedCorrection).toBe(true);
    expect(updatedView.sourceStatus).toBe(SOURCE_STATUSES.VERIFIED);
    expect(updatedView.openReportCount).toBe(0);

    // Baseline module constant remains immutable
    expect(EMERGENCY_HELPLINES.find((h) => h.id === 'disaster-management-1070').number).toBe('1070');

    // Audit history records exact before/after diff with role-only actor label
    const diffEntry = staged.state.auditLog[0];
    expect(diffEntry.action).toBe('verified_correction_staged');
    expect(diffEntry.actorRole).toBe(ROLES.REVIEWER);
    expect(diffEntry.beforeSnapshot.number).toBe('1070');
    expect(diffEntry.afterSnapshot.number).toBe('1078');
    expect(diffEntry.sourceUrl).toBe('https://ndma.gov.in/helplines');

    // Terminal state rejects subsequent transition
    const postTerminal = transitionReportStatus(
      staged.state,
      {
        reportId: sub.report.id,
        toStatus: REPORT_STATUSES.REJECTED,
        reviewerNote: 'Should not allow post-terminal rejection.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(postTerminal.ok).toBe(false);
    expect(postTerminal.errorCode).toBe('invalid_transition');
  });

  it('requires a reason to reject a report and prevents unlisted entries from patching baseline listings', () => {
    const unlisted = submitHelplineReport(
      createInitialWorkflowState(),
      makeValidReport({
        listingId: 'unlisted',
        unlistedServiceName: 'State Flood Desk',
        suggestedNumber: '1077',
      }),
      { now: NOW, referenceDate: REF_DATE }
    );
    const inReview = transitionReportStatus(
      unlisted.state,
      { reportId: unlisted.report.id, toStatus: REPORT_STATUSES.UNDER_REVIEW },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    const cannotPatch = transitionReportStatus(
      inReview.state,
      {
        reportId: unlisted.report.id,
        toStatus: REPORT_STATUSES.VERIFIED_CORRECTION_STAGED,
        authoritativeSourceUrl: 'https://ndma.gov.in/',
        lastVerifiedDate: REF_DATE,
        reviewerNote: 'Trying to patch baseline with unlisted report.',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(cannotPatch.ok).toBe(false);
    expect(cannotPatch.errorCode).toBe('unlisted_cannot_patch_baseline');

    const missingReason = transitionReportStatus(
      inReview.state,
      {
        reportId: unlisted.report.id,
        toStatus: REPORT_STATUSES.REJECTED,
        reviewerNote: '',
      },
      { actorRole: ROLES.REVIEWER, now: NOW, referenceDate: REF_DATE }
    );
    expect(missingReason.ok).toBe(false);
    expect(missingReason.errorCode).toBe('missing_reviewer_note');
  });
});

describe('storage resilience', () => {
  function createMemoryStorage(initial = {}) {
    const map = new Map(Object.entries(initial));
    return {
      getItem: (key) => (map.has(key) ? map.get(key) : null),
      setItem: (key, val) => map.set(key, val),
      removeItem: (key) => map.delete(key),
    };
  }

  it('defaults to memory-only and supports opt-in save/load/clear', () => {
    const store = createMemoryStorage();
    const initial = loadPersistedState(store);
    expect(initial.state.persistLocally).toBe(false);

    const saved = savePersistedState(
      { reports: [{ id: 'EHR-1', status: 'submitted' }], auditLog: [], verifiedCorrections: {} },
      store
    );
    expect(saved.ok).toBe(true);
    const reloaded = loadPersistedState(store);
    expect(reloaded.state.persistLocally).toBe(true);
    expect(reloaded.state.reports).toHaveLength(1);

    clearPersistedState(store);
    expect(store.getItem(STORAGE_KEY)).toBeNull();
  });

  it('handles corrupt JSON, wrong schemaVersion, and QuotaExceededError cleanly', () => {
    const corrupt = createMemoryStorage({ [STORAGE_KEY]: '{not-json' });
    expect(loadPersistedState(corrupt).notice).toContain('could not be read');

    const outdated = createMemoryStorage({
      [STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, reports: [] }),
    });
    expect(loadPersistedState(outdated).notice).toContain('outdated or invalid');

    const fullStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    const res = savePersistedState({ reports: [], auditLog: [], verifiedCorrections: {} }, fullStorage);
    expect(res.ok).toBe(false);
    expect(res.notice).toContain('memory only');
  });
});
