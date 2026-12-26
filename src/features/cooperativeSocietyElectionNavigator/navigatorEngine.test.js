import { describe, expect, it } from 'vitest';
import {
  CORRECTION_CHECKLIST_ITEMS,
  ELECTION_NOTICES,
  STALE_VERIFICATION_DAYS,
} from './catalog.js';
import {
  buildElectionNoticeSummary,
  buildPrintableNotes,
  buildVersionChain,
  describeAttachmentStatus,
  detectOfficerChange,
  diffDays,
  evaluateFreshness,
  evaluateObjectionWindow,
  filterNotices,
  findOverlappingSocietyNames,
  getOverlappingPeersForNotice,
  hasAttachmentIssue,
  isSafeHttpUrl,
  normalizeSocietyName,
  parseIsoDate,
  redactPrivateText,
  splitRulesByAuthority,
  validateChecklistSelection,
} from './navigatorEngine.js';

describe('navigatorEngine URL & date validation', () => {
  it('accepts only http/https URLs and rejects unsafe protocols', () => {
    expect(isSafeHttpUrl('https://scea.maharashtra.gov.in/')).toBe(true);
    expect(isSafeHttpUrl('http://example.org/notice')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpUrl('ftp://files.example.org/roll.pdf')).toBe(false);
    expect(isSafeHttpUrl('not-a-url')).toBe(false);
    expect(isSafeHttpUrl('')).toBe(false);
  });

  it('parses valid ISO dates strictly and rejects impossible dates', () => {
    expect(parseIsoDate('2024-02-29')).not.toBeNull();
    expect(parseIsoDate('2026-02-29')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
    expect(diffDays('2026-12-20', '2026-12-26')).toBe(6);
    expect(diffDays('invalid', '2026-12-26')).toBeNull();
  });

  it('enforces the exact 180-day freshness/staleness boundary', () => {
    expect(STALE_VERIFICATION_DAYS).toBe(180);
    // 180 days before 2026-12-26 is 2026-06-29
    expect(evaluateFreshness('2026-06-29', '2026-12-26').status).toBe('current');
    // 181 days before 2026-12-26 is 2026-06-28
    expect(evaluateFreshness('2026-06-28', '2026-12-26').status).toBe('stale');
    expect(evaluateFreshness(null, '2026-12-26').status).toBe('unverified');
    expect(evaluateFreshness('2027-01-10', '2026-12-26').status).toBe('future_dated');
  });

  it('evaluates objection window inclusive start/end boundaries accurately', () => {
    const win = { startDate: '2026-12-10', endDate: '2026-12-20', isExtended: false };
    expect(evaluateObjectionWindow(win, '2026-12-09').status).toBe('upcoming');
    expect(evaluateObjectionWindow(win, '2026-12-10').status).toBe('open');
    expect(evaluateObjectionWindow(win, '2026-12-18').status).toBe('closing_soon');
    expect(evaluateObjectionWindow(win, '2026-12-20').status).toBe('closing_soon');
    expect(evaluateObjectionWindow(win, '2026-12-20').daysRemaining).toBe(0);
    expect(evaluateObjectionWindow(win, '2026-12-21').status).toBe('closed');

    const extended = { startDate: '2026-12-18', endDate: '2026-12-29', isExtended: true };
    expect(evaluateObjectionWindow(extended, '2026-12-26').status).toBe('extended_by_amendment');
    expect(evaluateObjectionWindow(extended, '2026-12-29').label).toContain('final day');

    expect(evaluateObjectionWindow({ startDate: null, endDate: null }, '2026-12-26').status).toBe(
      'not_notified',
    );
    expect(
      evaluateObjectionWindow({ startDate: '2026-12-20', endDate: '2026-12-10' }, '2026-12-15')
        .status,
    ).toBe('invalid');
  });
});

describe('navigatorEngine overlap detection, versioning, officer changes & filtering', () => {
  it('detects overlapping society names across different jurisdictions and suffix variants', () => {
    expect(normalizeSocietyName('Sunrise Cooperative Housing Society Ltd.')).toBe(
      normalizeSocietyName('Sunrise Co-operative Housing Society Limited'),
    );

    const overlaps = findOverlappingSocietyNames(ELECTION_NOTICES);
    const sunriseKey = normalizeSocietyName('Sunrise Cooperative Housing Society Ltd.');
    expect(overlaps[sunriseKey]).toHaveLength(2);

    const puneNotice = ELECTION_NOTICES.find((n) => n.id === 'MH-HSG-2026-101-V2');
    const peers = getOverlappingPeersForNotice(puneNotice, overlaps);
    expect(peers).toHaveLength(1);
    expect(peers[0].registrationNumber).toBe('DL-SW-CGHS-DEMO-8821');
  });

  it('builds chronological version chains for revised voter lists and postponements', () => {
    const puneV2 = ELECTION_NOTICES.find((n) => n.id === 'MH-HSG-2026-101-V2');
    const chain = buildVersionChain(puneV2, ELECTION_NOTICES);
    expect(chain.map((v) => v.id)).toEqual(['MH-HSG-2026-101-V1', 'MH-HSG-2026-101-V2']);
    expect(chain[0].revisionStatus).toBe('superseded');
    expect(chain[1].revisionStatus).toBe('revised');
    expect(chain[0].draftVoterList.date).not.toBe(chain[1].draftVoterList.date);
    expect(chain[0].finalVoterList.date).not.toBe(chain[1].finalVoterList.date);

    const mscsV2 = ELECTION_NOTICES.find((n) => n.id === 'CRCS-MSCS-2026-301-V2');
    const mscsChain = buildVersionChain(mscsV2, ELECTION_NOTICES);
    expect(mscsChain).toHaveLength(2);
    expect(mscsChain[1].changeType).toBe('postponement');
  });

  it('flags changed Election Officers without storing personal contact details', () => {
    const changed = ELECTION_NOTICES.find((n) => n.id === 'MH-HSG-2026-101-V2');
    const unchanged = ELECTION_NOTICES.find((n) => n.id === 'CRCS-MSCS-2026-301-V2');

    const changedInfo = detectOfficerChange(changed);
    expect(changedInfo.hasChanged).toBe(true);
    expect(changedInfo.changedFromOrderRef).toBe('DEMO/RO/PN/2026/09');
    expect(changedInfo.currentOrderRef).toBe('DEMO/RO/PN/2026/44');

    expect(detectOfficerChange(unchanged).hasChanged).toBe(false);
  });

  it('filters notices accurately by jurisdiction, society type, flags, and superseded toggle', () => {
    const activeOnly = filterNotices(ELECTION_NOTICES, { includeSuperseded: false });
    expect(activeOnly.every((n) => n.revisionStatus !== 'superseded')).toBe(true);

    const withSuperseded = filterNotices(ELECTION_NOTICES, { includeSuperseded: true });
    expect(withSuperseded.length).toBeGreaterThan(activeOnly.length);

    const maharashtraHousing = filterNotices(ELECTION_NOTICES, {
      jurisdictionId: 'maharashtra',
      societyType: 'housing',
    });
    expect(maharashtraHousing.map((n) => n.id)).toEqual(['MH-HSG-2026-101-V2']);

    const attachmentIssues = filterNotices(ELECTION_NOTICES, { onlyAttachmentIssues: true });
    expect(attachmentIssues.every((n) => hasAttachmentIssue(n.attachmentStatus))).toBe(true);
    expect(attachmentIssues.map((n) => n.id)).toEqual(
      expect.arrayContaining(['DL-HSG-2026-205-V1', 'KA-PACS-2026-412-V1', 'UNIDX-CON-2026-999-V1']),
    );

    const officerChanged = filterNotices(ELECTION_NOTICES, { statusFilter: 'officer_changed' });
    expect(officerChanged.map((n) => n.id)).toEqual(
      expect.arrayContaining(['MH-HSG-2026-101-V2', 'MH-BNK-2026-508-V1']),
    );

    const stale = filterNotices(ELECTION_NOTICES, {
      statusFilter: 'stale',
      referenceDate: '2026-12-26',
    });
    expect(stale.map((n) => n.id)).toContain('KA-PACS-2026-412-V1');

    const unavailable = filterNotices(ELECTION_NOTICES, { statusFilter: 'unavailable' });
    expect(unavailable.map((n) => n.id)).toEqual(['UNIDX-CON-2026-999-V1']);

    expect(describeAttachmentStatus('unreadable_scan').label).toMatch(/Unreadable/i);
    expect(describeAttachmentStatus('missing_attachment').label).toMatch(/Missing/i);
  });

  it('separates statutory requirements from society-specific bylaws', () => {
    const notice = ELECTION_NOTICES.find((n) => n.id === 'MH-HSG-2026-101-V2');
    const { statutory, bylaw } = splitRulesByAuthority(notice.eligibilityRules);
    expect(statutory.length).toBeGreaterThanOrEqual(1);
    expect(bylaw.length).toBeGreaterThanOrEqual(1);
    expect(statutory.every((r) => r.layer === 'statutory')).toBe(true);
    expect(bylaw.every((r) => r.layer === 'bylaw')).toBe(true);
  });

  it('computes summary metrics cleanly', () => {
    const summary = buildElectionNoticeSummary(ELECTION_NOTICES, '2026-12-26');
    expect(summary.totalRecords).toBe(ELECTION_NOTICES.length);
    expect(summary.overlappingNameGroups).toBe(1);
    expect(summary.officerChangedCount).toBe(2);
    expect(summary.attachmentIssueCount).toBe(3);
    expect(summary.unavailableCount).toBe(1);
    expect(summary.staleCount).toBeGreaterThanOrEqual(1);
  });
});

describe('navigatorEngine checklist, PII redaction & printable notes', () => {
  it('validates required vs optional checklist items', () => {
    const items = CORRECTION_CHECKLIST_ITEMS.omission;
    const none = validateChecklistSelection(items, []);
    expect(none.isReady).toBe(false);
    expect(none.completedCount).toBe(0);

    const allRequired = items.filter((i) => i.required).map((i) => i.id);
    const ready = validateChecklistSelection(items, allRequired);
    expect(ready.isReady).toBe(true);
    expect(ready.missingRequired).toHaveLength(0);
  });

  it('redacts emails, phones, 12-digit IDs, PANs, folio refs, and flat numbers', () => {
    const raw =
      'Reach me at member@example.com or +91 9876543210. ID 1234 5678 9012, PAN ABCDE1234F, Folio: F-9921, Flat B-402.';
    const safe = redactPrivateText(raw);
    expect(safe).not.toContain('member@example.com');
    expect(safe).not.toContain('9876543210');
    expect(safe).not.toContain('1234 5678 9012');
    expect(safe).not.toContain('ABCDE1234F');
    expect(safe).not.toContain('F-9921');
    expect(safe).not.toContain('B-402');
    expect(safe).toContain('[REDACTED_EMAIL]');
    expect(safe).toContain('[REDACTED_PHONE]');
    expect(safe).toContain('[REDACTED_ID]');
    expect(safe).toContain('[REDACTED_PAN]');
    expect(safe).toContain('[REDACTED_REF]');
    expect(safe).toContain('[REDACTED_UNIT]');
  });

  it('generates printable notes with disclaimers, separate dates, and redacted notes', () => {
    const notice = ELECTION_NOTICES.find((n) => n.id === 'MH-HSG-2026-101-V2');
    const output = buildPrintableNotes({
      notice,
      mode: 'inaccurate',
      checklistItems: CORRECTION_CHECKLIST_ITEMS.inaccurate,
      checkedIds: ['in-notice-match'],
      privateNotes: 'Call 9876543210 about Flat A-12',
      referenceDate: '2026-12-26',
    });

    expect(output).toContain('NOT an official filing');
    expect(output).toContain('Inaccurate entry / clerical error');
    expect(output).toContain('Draft voter list date: 2026-12-18');
    expect(output).toContain('Final voter list date: 2027-01-08');
    expect(output).toContain('CHANGED FROM PREVIOUS ORDER');
    expect(output).toContain('STATUTORY');
    expect(output).toContain('SOCIETY BYLAW');
    expect(output).not.toContain('9876543210');
    expect(output).not.toContain('A-12');
    expect(output).toContain('[REDACTED_PHONE]');
  });
});
